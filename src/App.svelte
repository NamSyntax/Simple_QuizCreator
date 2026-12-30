<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    Plus,
    Upload,
    ArrowUpRight,
    ArrowDownToLine,
    Pencil,
    Trash2,
    Check,
    Search,
    Undo2,
    Play,
    ChevronDown,
    ArrowUp,
    ArrowDown,
    Layers3,
    CloudOff,
    RotateCcw,
    FolderPlus,
    BookOpen,
    FileDown,
    CircleHelp,
  } from '@lucide/svelte';
  import {
    start,
    count,
    complete,
    misses,
    type Notebook,
    type Question,
    type Round,
  } from './study.ts';
  import { load, commit, type Shelf } from './storage.ts';
  import { download, toJson, toLegacy, title, MAX_TITLE, MAX_QUESTIONS } from './format.ts';
  import { samples } from './examples.ts';
  import Editor from './Editor.svelte';
  import Practice from './Practice.svelte';
  import Dialog from './Dialog.svelte';
  import Importer from './Importer.svelte';

  let shelf = $state.raw<Shelf>({ revision: 0, decks: [] });
  let loaded = $state(false);
  let temporary = $state(false);
  let busy = $state(false);
  let error = $state('');
  let message = $state('');
  let active = $state('');
  let studying = $state(false);
  let query = $state('');
  let modal = $state<'editor' | 'import' | 'new' | 'rename' | 'export' | 'help' | null>(null);
  let draftTitle = $state('');
  let editIndex = $state(0);
  let shuffled = $state(false);
  let undo = $state.raw<{ decks: Notebook[]; selected: string } | null>(null);
  let deck = $derived(shelf.decks.find((item) => item.id === active));
  let finished = $derived(deck?.round && complete(deck.round));
  let rows = $derived(
    (deck?.questions ?? [])
      .map((q, i) => ({ q, i }))
      .filter(({ q }) =>
        [q.prompt, ...q.choices, q.explanation].some((s) =>
          s.toLowerCase().includes(query.trim().toLowerCase()),
        ),
      ),
  );
  let heading = $state<HTMLHeadingElement>();
  let incompatible = $derived(deck?.questions.some((q) => q.choices.length !== 2));
  let messageTimer: ReturnType<typeof setTimeout>;
  function notify(info: string) {
    message = info;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (message = ''), 5000);
  }
  function close() {
    if (busy) return;
    modal = null;
    error = '';
  }
  function navigate(id: string, practice = false) {
    active = id;
    studying = practice;
    query = '';
    error = '';
    modal = null;
    history.replaceState(null, '', '#' + id + (practice ? '/study' : ''));
    tick().then(() => {
      if (practice) document.querySelector<HTMLElement>('#main h1')?.focus();
      else heading?.focus();
      window.scrollTo(0, 0);
    });
  }
  onMount(() => {
    async function initialize() {
      try {
        shelf = await load();
      } catch {
        shelf = { revision: 0, decks: samples };
        temporary = true;
      }
      const [requested, view] = location.hash.slice(1).split('/');
      const selected = shelf.decks.find((d) => d.id === requested) ?? shelf.decks[0];
      active = selected?.id ?? '';
      studying = !!selected?.round && requested === active && view === 'study';
      loaded = true;
    }
    initialize();
    return () => clearTimeout(messageTimer);
  });
  async function persist(decks: Notebook[], kind: 'edit' | 'undo' | 'practice' = 'edit') {
    if (busy) return false;
    busy = true;
    error = '';
    const next = { revision: shelf.revision + 1, decks };
    try {
      if (!temporary) await commit(next);
      undo = kind === 'edit' ? { decks: shelf.decks, selected: active } : null;
      shelf = next;
      modal = null;
      return true;
    } catch (e) {
      error = 'Could not save. ' + (e as Error).message;
      return false;
    } finally {
      busy = false;
    }
  }
  async function restore() {
    const snapshot = undo;
    if (snapshot && (await persist(snapshot.decks, 'undo'))) {
      navigate(snapshot.selected);
      notify('Change undone.');
    }
  }
  function replace(item: Notebook) {
    return shelf.decks.map((d) => (d.id === item.id ? item : d));
  }
  async function saveDeck(item: Notebook, info: string, reset = false) {
    const current = shelf.decks.find((d) => d.id === item.id);
    if (
      shelf.decks.some(
        (d) => d.id !== item.id && d.title.toLowerCase() === item.title.toLowerCase(),
      )
    ) {
      error = 'A deck with this name already exists. Choose another name.';
      return;
    }
    if (
      reset &&
      current?.round &&
      !confirm('Changing these questions clears this deck’s current round and results. Continue?')
    )
      return;
    if (await persist(current ? replace(item) : [item, ...shelf.decks])) {
      if (current?.id !== active) navigate(item.id);
      else query = '';
      notify(temporary ? 'Temporary change. Export this deck before leaving.' : info);
    }
  }
  function saveTitle() {
    try {
      const name = title(draftTitle);
      if (modal === 'rename' && deck) saveDeck({ ...deck, title: name }, 'Deck renamed.');
      else
        saveDeck(
          { id: crypto.randomUUID(), title: name, questions: [], round: null },
          'Deck created.',
        );
    } catch (e) {
      error = (e as Error).message;
    }
  }
  function showTitle(rename = false) {
    error = '';
    draftTitle = rename && deck ? deck.title : '';
    modal = rename ? 'rename' : 'new';
  }
  function saveQuestions(questions: Question[], info = 'Question saved.') {
    if (!deck) return;
    saveDeck({ ...deck, questions, round: null }, info, true);
  }
  function move(i: number, delta: number) {
    if (!deck) return;
    const list = [...deck.questions];
    [list[i], list[i + delta]] = [list[i + delta], list[i]];
    saveQuestions(list, 'Question moved.');
  }
  function openEditor(i: number) {
    error = '';
    editIndex = i;
    modal = 'editor';
  }
  async function removeDeck() {
    if (
      !deck ||
      !confirm('Delete “' + deck.title + '” and its practice results from this browser?')
    )
      return;
    const remaining = shelf.decks.filter((d) => d !== deck);
    if (await persist(remaining)) {
      navigate(remaining[0]?.id ?? '');
      notify('Deck deleted.');
    }
  }
  async function saveRound(round: Round) {
    if (!deck) return false;
    return persist(replace({ ...deck, round }), 'practice');
  }
  async function begin(retry = false, resume = false) {
    if (!deck) return;
    if (resume && deck.round) {
      navigate(deck.id, true);
      return;
    }
    const id = deck.id;
    if ((await saveRound(start(deck, retry, shuffled))) && id === active) navigate(id, true);
  }
  async function startOver() {
    if (!deck || !confirm('Discard this unfinished round and start over with all questions?'))
      return;
    await begin();
  }
  function exportFile(legacy: boolean) {
    if (!deck) return;
    download(deck.title, legacy ? toLegacy(deck) : toJson(deck), legacy ? 'txt' : 'json');
    close();
  }
</script>

<svelte:window
  onbeforeunload={(event) => {
    if (busy || (temporary && shelf.revision > 0)) event.preventDefault();
  }}
/>
<svelte:head><title>{deck?.title ?? 'Quiz library'} · Flipmark</title></svelte:head>
<a
  href="#main"
  class="skip"
  onclick={(e) => {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }}
>
  Skip to content
</a>
<header>
  <div class="top">
    <div class="brand"><img src="/mark.svg" width="40" height="40" alt="" />Flipmark</div>
    {#if loaded}
      <span class="quiet privacy">
        {#if temporary}<CloudOff />Temporary session{:else}<Check />{busy
            ? 'Saving…'
            : 'Saved in this browser'}{/if}
      </span>
      {#if !studying}
        <button
          class="secondary import-button"
          onclick={() => {
            error = '';
            modal = 'import';
          }}
        >
          <Upload />Import
        </button>
        <button class="primary" onclick={() => showTitle()}><Plus />New deck</button>
      {/if}
      <button
        class="icon help"
        aria-label="Help and storage"
        title="Help and storage"
        onclick={() => (modal = 'help')}
      >
        <CircleHelp />
      </button>
    {/if}
  </div>
</header>
{#if temporary}
  <p class="warning" role="alert">
    Browser storage is unavailable. Changes in this tab are temporary. Export each deck before
    reloading. Other saved data has not been changed.
  </p>
{/if}
{#if !loaded}<p class="loading">Opening your library…</p>
{:else if studying && deck?.round}
  <Practice
    {deck}
    {busy}
    {error}
    save={saveRound}
    restart={(missed) => begin(missed)}
    close={() => navigate(active)}
  />
{:else}
  <div class="workspace">
    <aside aria-label="Deck library">
      <div class="line library-title">
        <h2>My decks</h2>
        <span class="pill">{shelf.decks.length}</span>
      </div>
      <nav aria-label="Choose a deck">
        {#each shelf.decks as d, i (d.id)}
          <button
            class="deck-link"
            aria-current={d === deck ? 'page' : undefined}
            onclick={() => navigate(d.id)}
          >
            <span class={'mini tone' + (i % 4)}><Layers3 /></span>
            <span><strong>{d.title}</strong><small>{count(d.questions.length)}</small></span>
          </button>
        {/each}
      </nav>
      <button class="text add" onclick={() => showTitle()}><FolderPlus />Create a deck</button>
      <div class="mobile-select">
        <select
          aria-label="Choose deck"
          value={active}
          onchange={(e) => navigate(e.currentTarget.value)}
        >
          {#each shelf.decks as d}<option value={d.id}>{d.title}</option>{/each}
        </select><ChevronDown />
      </div>
      {#if undo}<button class="text undo" onclick={restore}><Undo2 />Undo last change</button>{/if}
    </aside>
    <main id="main" tabindex="-1">
      {#if error && !modal}<p class="error" role="alert">{error}</p>{/if}
      {#if deck}
        <section class={['hero', { alternate: deck.id !== 'moon' }]}>
          <div class="hero-meta">
            <span class="eyebrow"><BookOpen />{count(deck.questions.length)}</span>
            <div class="tools">
              <button
                class="icon"
                aria-label="Rename deck"
                title="Rename deck"
                onclick={() => showTitle(true)}
              >
                <Pencil />
              </button>
              <button
                class="icon"
                aria-label="Delete deck"
                title="Delete deck"
                onclick={removeDeck}
              >
                <Trash2 />
              </button>
            </div>
          </div>
          <h1 tabindex="-1" bind:this={heading}>{deck.title}</h1>
          {#if deck.round}
            <p>
              {finished
                ? count(deck.round.order.length - misses(deck).length, 'answer') +
                  ' correct out of ' +
                  deck.round.order.length
                : deck.round.picks.length + ' of ' + deck.round.order.length + ' answered'}
            </p>
          {/if}
          <div class="buttons">
            {#if deck.questions.length}
              <button
                class="light"
                disabled={busy}
                onclick={() => begin(false, !!deck?.round && !finished)}
              >
                <Play fill="currentColor" />{finished
                  ? 'Practice again'
                  : deck.round
                    ? 'Resume practice'
                    : 'Start practice'}
              </button>
              {#if finished}<button class="ghost" onclick={() => begin(false, true)}>
                  View results<ArrowUpRight />
                </button>{/if}
              {#if deck.round && !finished}<button
                  class="ghost"
                  disabled={busy}
                  onclick={startOver}
                >
                  <RotateCcw />Start over
                </button>{/if}
              {#if !deck.round || finished}
                <label class="shuffle">
                  <input type="checkbox" bind:checked={shuffled} /> Shuffle questions
                </label>
              {/if}
            {:else}
              <button class="light" onclick={() => openEditor(0)}>
                <Plus />Add first question
              </button>
            {/if}
          </div>
        </section>
        {#if finished && misses(deck).length}
          <div class="retry">
            <span>{count(misses(deck).length)} missed in your last round</span><button
              class="text"
              onclick={() => begin(true)}
            >
              <RotateCcw />Retry missed
            </button>
          </div>
        {/if}
        <div class="line section-title">
          <h2>Questions</h2>
          <div class="buttons">
            <button
              class="secondary"
              disabled={!deck.questions.length}
              onclick={() => (modal = 'export')}
            >
              <ArrowDownToLine />Export
            </button>
            {#if deck.questions.length}<button
                class="primary"
                disabled={deck.questions.length >= MAX_QUESTIONS}
                onclick={() => openEditor(deck!.questions.length)}
              >
                <Plus />Add question
              </button>{/if}
          </div>
        </div>
        {#if deck.questions.length}
          {#if deck.questions.length === MAX_QUESTIONS}
            <p class="hint">Deck full. Start a new deck to add more questions.</p>
          {/if}
          <label class="search">
            <Search /><input
              type="search"
              aria-label="Search questions"
              placeholder="Search questions and answers"
              bind:value={query}
            />
          </label>
          <div class="list">
            {#each rows as { q, i } (q)}
              <article class="row">
                <span class="num">{String(i + 1).padStart(2, '0')}</span>
                <div class="question-body">
                  <h3>{q.prompt}</h3>
                  <details>
                    <summary>
                      {count(q.choices.length, 'choice')}{q.explanation
                        ? ' · Explanation'
                        : ''}<ChevronDown />
                    </summary>
                    <ol class="key" type="A">
                      {#each q.choices as option, j}<li class={{ answer: j === q.answer }}>
                          {option}{#if j === q.answer}
                            <span class="correct"><Check />Correct</span>{/if}
                        </li>{/each}
                    </ol>
                    {#if q.explanation}<p class="hint">{q.explanation}</p>{/if}
                    <div class="buttons">
                      <button class="text" disabled={i === 0} onclick={() => move(i, -1)}>
                        <ArrowUp />Move up
                      </button>
                      <button
                        class="text"
                        disabled={i === deck.questions.length - 1}
                        onclick={() => move(i, 1)}
                      >
                        <ArrowDown />Move down
                      </button>
                      <button
                        class="text danger"
                        onclick={() => {
                          if (confirm('Delete question ' + (i + 1) + '?'))
                            saveQuestions(
                              deck!.questions.filter((_, j) => i !== j),
                              'Question deleted.',
                            );
                        }}
                      >
                        <Trash2 />Delete
                      </button>
                    </div>
                  </details>
                </div>
                <button
                  class="icon edit"
                  aria-label={'Edit question ' + (i + 1)}
                  title="Edit question"
                  onclick={() => openEditor(i)}
                >
                  <Pencil />
                </button>
              </article>
            {:else}<div class="empty">
                <h3>No matching questions</h3>
                <button class="text" onclick={() => (query = '')}>Clear search</button>
              </div>
            {/each}
          </div>
        {:else}
          <div class="empty">
            <h3>This deck is ready for its first question.</h3>
            <p>Add two to four choices and mark one correct answer, or import a text file.</p>
            <button class="secondary" onclick={() => (modal = 'import')}>
              <Upload />Import questions
            </button>
          </div>
        {/if}
      {:else}
        <div class="empty">
          <h1>Your library is empty</h1>
          <p>Create a new deck or bring in questions from a file.</p>
          <button
            class="secondary"
            onclick={async () => {
              if (await persist(samples)) navigate(samples[0].id);
            }}
          >
            Restore starter decks
          </button>
        </div>
      {/if}
    </main>
  </div>
{/if}
<div role="status" class={['toast', { visible: !!message }]}>{message}</div>
{#if modal === 'editor' && deck}
  <Editor
    {busy}
    storageError={error}
    questions={deck.questions}
    index={editIndex}
    save={saveQuestions}
    {close}
  />
{:else if modal === 'import'}
  <Importer
    {busy}
    storageError={error}
    decks={shelf.decks}
    save={(item) => saveDeck(item, 'Questions imported.', true)}
    {close}
  />
{:else if modal === 'new' || modal === 'rename'}
  <Dialog heading={modal === 'new' ? 'New deck' : 'Rename deck'} {close}>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        saveTitle();
      }}
    >
      <label>
        Deck name<input
          data-focus
          bind:value={draftTitle}
          required
          maxlength={MAX_TITLE}
          placeholder="e.g. Italian verbs"
          oninput={() => (error = '')}
        />
      </label>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="actions">
        <button class="secondary" type="button" onclick={close}>Cancel</button><button
          disabled={busy}
          class="primary"
        >
          {modal === 'new' ? 'Create deck' : 'Save name'}
        </button>
      </div>
    </form>
  </Dialog>
{:else if modal === 'export' && deck}
  <Dialog heading="Export deck" {close}>
    <p>Both formats include the correct answers. Practice progress stays in this browser.</p>
    <button class="download" onclick={() => exportFile(false)}>
      <FileDown /><span>
        <b>Flipmark JSON</b><small>Deck name, questions, choices and explanations</small>
      </span>
    </button>

    <button class="download" disabled={incompatible} onclick={() => exportFile(true)}>
      <FileDown /><span>
        <b>Legacy A/B text</b><small>
          {incompatible
            ? 'Requires exactly two choices on every question.'
            : 'Omits the deck name and explanations.'}
        </small>
      </span>
    </button>
  </Dialog>
{:else if modal === 'help'}
  <Dialog heading="Using Flipmark" {close}>
    <h3>Try a round</h3>
    <p>
      Start practice, choose a letter and check your answer. Use A–D and Enter, or Tab and Space. Go
      back to pause. Resume on the deck page. At the end, review your answers or retry only the
      questions you missed.
    </p>
    <h3>Keep a copy</h3>
    <p>
      Decks and the latest round for each deck stay in this browser at this address. Clearing site
      data, changing profiles or closing a private window can make them unavailable. Export each
      deck as JSON before you switch devices. Exports do not include practice progress.
    </p>
    <h3>Make changes</h3>
    <p>
      Expand a question to see its answer, reorder it or delete it. The last edit can be undone
      until you make another change, practice or reload. Editing questions starts the deck over.
    </p>
  </Dialog>
{/if}
