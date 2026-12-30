<script lang="ts">
  import { ArrowRight, Check, X, ArrowLeft, RotateCcw, CheckCircle2 } from '@lucide/svelte';
  import { tick } from 'svelte';
  import {
    check,
    advance,
    misses,
    complete,
    letter,
    count,
    type Notebook,
    type Round,
  } from './study.ts';
  let {
    deck,
    close,
    save,
    restart,
    busy,
    error,
  }: {
    deck: Notebook;
    close: () => void;
    save: (round: Round) => Promise<boolean>;
    restart: (missed: boolean) => void;
    busy: boolean;
    error: string;
  } = $props();
  let round = $derived(deck.round!);
  let done = $derived(complete(round));
  let question = $derived(deck.questions[round.order[round.cursor]]);
  let pick = $derived(round.picks[round.cursor]);
  let missed = $derived(misses(deck));
  let selected = $state(-1);
  let heading = $state<HTMLHeadingElement>();
  let review = $derived(
    round.order.map((i, j) => ({
      item: deck.questions[i],
      right: deck.questions[i].answer === round.picks[j],
    })),
  );
  let choices = $derived(
    question?.choices.map((option, i) => ({
      option,
      good: pick !== undefined && i === question.answer,
      bad: pick === i && i !== question.answer,
    })),
  );
  let action = $state<HTMLButtonElement>();
  async function proceed() {
    if (busy || done) return;
    if (pick === undefined) {
      if (selected < 0) return;
      if (await save(check(deck, selected))) {
        await tick();
        action?.focus();
      }
    } else if (await save(advance(round))) {
      selected = -1;
      await tick();
      heading?.focus();
      window.scrollTo(0, 0);
    }
  }
  function shortcut(e: KeyboardEvent) {
    if (
      document.querySelector('dialog[open]') ||
      done ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.isComposing ||
      e.repeat ||
      busy
    )
      return;
    if (e.key === 'Escape') {
      close();
      return;
    }
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      proceed();
      return;
    }
    if (pick !== undefined) return;
    const k = e.key.toUpperCase();
    const i = 'ABCD'.indexOf(k);
    if (i >= 0 && i < question.choices.length && k.length === 1) {
      e.preventDefault();
      selected = i;
      tick().then(() => action?.focus());
    }
  }
</script>

<svelte:window onkeydown={shortcut} />
<main id="main" class="study" tabindex="-1">
  <div class="line">
    <button class="secondary" onclick={close}><ArrowLeft />Back to deck</button>
    <span class="quiet">{deck.title}</span>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if done}
    <section class="sheet result">
      <div class="eyebrow">Round complete</div>
      <h1 tabindex="-1" bind:this={heading}>
        {round.order.length - missed.length} of {round.order.length} correct
      </h1>
      <p>
        {missed.length
          ? count(missed.length) + ' to revisit. Retry just those or practice the full deck.'
          : 'You got every question in this round right.'}
      </p>
      <div class="buttons">
        {#if missed.length}<button class="primary" disabled={busy} onclick={() => restart(true)}>
            <RotateCcw />Retry missed ({missed.length})
          </button>{/if}
        <button
          class={missed.length ? 'secondary' : 'primary'}
          disabled={busy}
          onclick={() => restart(false)}
        >
          Practice all
        </button>
      </div>
    </section>
    <h2>Review answers</h2>
    {#each review as { item, right }, j}
      <article class="review">
        <span class={right ? 'correct' : 'incorrect'}>
          {#if right}<Check />Correct{:else}<X />Missed{/if}
        </span>
        <h3>{item.prompt}</h3>
        {#if !right}<p>Your answer <strong>{item.choices[round.picks[j]]}</strong></p>{/if}
        <p>Correct answer <strong>{item.choices[item.answer]}</strong></p>
        {#if item.explanation}<p>{item.explanation}</p>{/if}
      </article>
    {/each}
  {:else}
    <section class="sheet">
      <div class="line">
        <b>Question {round.cursor + 1} of {round.order.length}</b>
        <span class="correct"><CheckCircle2 />{round.picks.length - missed.length} correct</span>
      </div>
      <progress max={round.order.length} value={round.picks.length} aria-label="Answers checked"
      ></progress>
      <h1 tabindex="-1" bind:this={heading}>{question.prompt}</h1>
      <div class="answers" role="group" aria-label="Answer choices">
        {#each choices as { option, good, bad }, i}
          <button
            class={['choice', { good, bad, selected: pick === undefined && selected === i }]}
            aria-pressed={(pick ?? selected) === i}
            disabled={pick !== undefined || busy}
            onclick={() => {
              selected = i;
              tick().then(() => action?.focus());
            }}
          >
            <span class="letter">{letter(i)}</span><span>{option}</span>
            {#if good}<Check aria-label="Correct" />{:else if bad}<X
                aria-label="Your answer"
              />{/if}
          </button>
        {/each}
      </div>
      <div role="status">
        {#if pick !== undefined}
          <div class="feedback">
            {#if pick === question.answer}<strong class="correct"><Check />Correct</strong>
            {:else}<strong class="incorrect"><X />Missed this one</strong>
              <p>
                Correct answer <b>{letter(question.answer)}. {question.choices[question.answer]}</b>
              </p>{/if}
            {#if question.explanation}<p>{question.explanation}</p>{/if}
          </div>
        {/if}
      </div>
      <div class="line next">
        <small>
          {pick === undefined
            ? 'Choose A–' + letter(question.choices.length - 1) + ' and press Enter'
            : 'Press Enter to continue'}
        </small>
        <button
          class="primary"
          disabled={busy || (pick === undefined && selected < 0)}
          bind:this={action}
          onclick={proceed}
        >
          {pick === undefined
            ? 'Check answer'
            : round.cursor === round.order.length - 1
              ? 'See results'
              : 'Next question'}<ArrowRight />
        </button>
      </div>
    </section>
  {/if}
</main>
