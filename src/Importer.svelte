<script lang="ts">
  import Dialog from './Dialog.svelte';
  import { readFile, merge, title, MAX_TITLE } from './format.ts';
  import { count, type Deck, type Notebook } from './study.ts';
  import { Upload, FileText } from '@lucide/svelte';
  let {
    decks,
    save,
    close,
    storageError,
    busy,
  }: {
    decks: Notebook[];
    save: (deck: Notebook) => void;
    close: () => void;
    storageError: string;
    busy: boolean;
  } = $props();
  let parsed = $state.raw<Deck | null>(null);
  let filename = $state('');
  let name = $state('');
  let target = $state('');
  let error = $state('');
  let reading = $state(false);
  let existing = $derived(decks.find((d) => d.id === target));
  let preview = $derived.by(() => {
    if (!parsed) return null;
    try {
      return { ...merge(existing?.questions ?? [], parsed.questions), issue: '' };
    } catch (e) {
      return { questions: [], added: 0, skipped: 0, issue: (e as Error).message };
    }
  });
  async function pick(file?: File) {
    if (!file) return;
    reading = true;
    error = '';
    parsed = null;
    filename = file.name;
    try {
      parsed = await readFile(file);
      name = parsed.title;
    } catch (e) {
      error = (e as Error).message;
    } finally {
      reading = false;
    }
  }
  function submit() {
    if (!preview || !parsed || !preview.added) return;
    try {
      save({
        id: existing?.id ?? crypto.randomUUID(),
        title: existing?.title ?? title(name),
        questions: preview.questions,
        round: null,
      });
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<Dialog heading="Import questions" {close}>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      submit();
    }}
  >
    <p>Choose a Flipmark JSON deck or a legacy A/B text file. Files stay in your browser.</p>
    <label class="file-picker">
      {#if filename}<FileText />{filename}{:else}<Upload />Choose a file{/if}
      <input
        type="file"
        disabled={reading}
        aria-label="Choose a file"
        accept=".json,.txt,application/json,text/plain"
        onchange={(e) => {
          pick(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
    </label>
    {#if reading}<p role="status">Reading file…</p>{/if}
    {#if parsed && preview}
      <label>
        Destination<select bind:value={target} onchange={() => (error = '')}>
          <option value="">Create a new deck</option>
          {#each decks as deck}
            <option value={deck.id}>Add to {deck.title}</option>
          {/each}
        </select>
      </label>
      {#if !existing}
        <label>
          Deck name<input
            maxlength={MAX_TITLE}
            bind:value={name}
            required
            oninput={() => (error = '')}
          />
        </label>
      {/if}
      {#if preview.issue}<p class="error" role="alert">{preview.issue}</p>
      {:else}
        <div class="panel" role="status">
          <b>{count(preview.added)} to add · {count(preview.skipped, 'duplicate')} skipped</b>
          {#if preview.added}
            <ol>
              {#each preview.questions.slice(existing?.questions.length ?? 0).slice(0, 3) as q}<li>
                  {q.prompt}
                </li>{/each}
            </ol>
            {#if preview.added > 3}<small>Plus {count(preview.added - 3)} more</small>{/if}
          {:else}<p>No new questions. Choose another file or destination.</p>{/if}
        </div>
      {/if}
    {:else}
      <details>
        <summary>Legacy file format</summary>
        <p>
          UTF-8 text, up to 500 questions. Start with the count. Use four lines for each question.
        </p>
        <pre>1
Which is larger?
Mars
Jupiter
B</pre>
      </details>
    {/if}
    {#if error || storageError}<p class="error" role="alert">{error || storageError}</p>{/if}
    <div class="actions">
      <button type="button" class="secondary" onclick={close}>Cancel</button><button
        class="primary"
        disabled={!preview?.added || busy}
      >
        Import
      </button>
    </div>
  </form>
</Dialog>
