<script lang="ts">
  import Dialog from './Dialog.svelte';
  import { question, merge, MAX_TEXT, MAX_OPTION } from './format.ts';
  import { letter, type Question } from './study.ts';
  import { Plus, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  let {
    questions,
    index,
    save,
    close,
    storageError,
    busy,
  }: {
    questions: Question[];
    index: number;
    save: (questions: Question[]) => void;
    close: () => void;
    storageError: string;
    busy: boolean;
  } = $props();
  const initial = untrack(
    () => questions[index] ?? { prompt: '', choices: ['', ''], answer: -1, explanation: '' },
  );
  let draft = $state<Question>(structuredClone(initial));
  let error = $state('');
  const dirty = $derived(JSON.stringify(initial) !== JSON.stringify(draft));
  function cancel() {
    if (!busy && (!dirty || window.confirm('Discard your unsaved question?'))) close();
  }
  function remove(i: number) {
    draft.choices.splice(i, 1);
    if (draft.answer === i) draft.answer = -1;
    else if (draft.answer > i) draft.answer--;
  }
  function submit() {
    try {
      const q = question(draft);
      const merged = merge(
        questions.filter((_, i) => i !== index),
        [q],
      );
      if (merged.skipped) throw new Error('This question already exists in the deck.');
      const next = [...questions];
      next[index] = q;
      save(next);
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<svelte:window
  onbeforeunload={(e) => {
    if (dirty) e.preventDefault();
  }}
/>
<Dialog heading={index === questions.length ? 'Add question' : 'Edit question'} close={cancel}>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      submit();
    }}
    oninput={() => (error = '')}
  >
    <label>
      Question<input
        data-focus
        bind:value={draft.prompt}
        maxlength={MAX_TEXT}
        required
        placeholder="What would you like to ask?"
      />
    </label>
    <fieldset>
      <legend>Answer choices</legend>
      <p class="hint">Select the circle beside the correct answer.</p>
      {#each draft.choices as _, i}
        <div class="option-input">
          <label class="key-radio">
            <input
              type="radio"
              name="answer"
              value={i}
              bind:group={draft.answer}
              aria-label={'Mark ' + letter(i) + ' correct'}
            />{letter(i)}
          </label>
          <input
            aria-label={'Choice ' + letter(i)}
            required
            maxlength={MAX_OPTION}
            bind:value={draft.choices[i]}
            placeholder={'Choice ' + letter(i)}
          />
          {#if draft.choices.length > 2}
            <button
              class="icon"
              type="button"
              aria-label={'Remove choice ' + letter(i)}
              onclick={() => remove(i)}
            >
              <X />
            </button>
          {/if}
        </div>
      {/each}
      {#if draft.choices.length < 4}
        <button class="text" type="button" onclick={() => draft.choices.push('')}>
          <Plus />Add choice
        </button>
      {/if}
    </fieldset>
    <label>
      Explanation <span class="quiet">(optional)</span>
      <input
        maxlength={MAX_TEXT}
        bind:value={draft.explanation}
        placeholder="Why is this answer correct?"
      />
    </label>
    {#if error || storageError}<p role="alert" class="error">{error || storageError}</p>{/if}
    <div class="actions">
      <button type="button" class="secondary" onclick={cancel}>Cancel</button><button
        class="primary"
        disabled={busy || !dirty}
      >
        Save question
      </button>
    </div>
  </form>
</Dialog>
