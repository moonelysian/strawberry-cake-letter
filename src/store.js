// 편지 저장소. supabase-config.js가 채워져 있으면 공유 저장, 아니면 localStorage.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-config.js';

export const isShared = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const store = isShared ? await createSharedStore() : createLocalStore();

/**
 * 두 저장소 모두 같은 모양이다.
 * subscribe(onChange): 지금 편지 전체를 넘기고, 바뀔 때마다 다시 넘긴다.
 * add({ author, content, design }) / remove(id): Promise
 * letter: { id, slot, author, content, design, createdAt, mine }
 */
function createLocalStore() {
  const KEY = 'strawberry-cake-letters';
  let listener = () => {};

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(data) ? data.map((l) => ({ ...l, mine: true })) : [];
    } catch {
      return [];
    }
  }

  function save(letters) {
    localStorage.setItem(KEY, JSON.stringify(letters));
    listener(load());
  }

  return {
    async subscribe(onChange) {
      listener = onChange;
      onChange(load());
    },
    async add({ author, content, design }) {
      const letters = load();
      // 지운 자리는 다시 쓰고, 남은 장식은 제자리에 있게 한다.
      const used = new Set(letters.map((l) => l.slot));
      let slot = 0;
      while (used.has(slot)) slot++;
      save([...letters, { id: crypto.randomUUID(), author, content, design, slot, createdAt: Date.now() }]);
    },
    async remove(id) {
      save(load().filter((l) => l.id !== id));
    },
  };
}

async function createSharedStore() {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(SUPABASE_URL, SUPABASE_KEY);
  let listener = () => {};
  let latest = 0; // 늦게 도착한 이전 응답은 버린다.

  async function refresh() {
    const request = ++latest;
    const [{ data: auth }, { data, error }] = await Promise.all([
      client.auth.getSession(),
      client.from('letters').select('*').order('created_at'),
    ]);
    if (error) throw error;
    if (request !== latest) return;
    const me = auth.session?.user.id;
    listener(data.map((row) => ({
      id: row.id,
      slot: row.slot,
      author: row.author,
      content: row.content,
      design: row.design,
      createdAt: row.created_at,
      mine: row.owner === me,
    })));
  }
  const refreshQuietly = () => refresh().catch((error) => console.error(error));

  return {
    async subscribe(onChange) {
      listener = onChange;
      client.channel('letters')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'letters' }, refreshQuietly)
        .subscribe();
      // 실시간 연결이 끊겼던 동안의 변화도 다시 읽는다.
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshQuietly(); });
      await refresh();
    },
    async add({ author, content, design }) {
      // 내 편지를 나중에 지울 수 있게 익명 로그인한다. 가입 절차는 없다.
      const { data } = await client.auth.getSession();
      if (!data.session) {
        const { error } = await client.auth.signInAnonymously();
        if (error) throw error;
      }
      const { error } = await client.from('letters').insert({ author, content, design });
      if (error) throw error;
      refreshQuietly(); // 저장은 끝났으므로 다시 읽기 실패는 오류로 알리지 않는다.
    },
    async remove(id) {
      const { error } = await client.from('letters').delete().eq('id', id);
      if (error) throw error;
      refreshQuietly();
    },
  };
}
