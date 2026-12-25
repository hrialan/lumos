<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import Icon from "./Icon.svelte";

  let {
    title,
    onclose,
    children,
  }: { title: string; onclose: () => void; children: Snippet } = $props();

  const titleId = $props.id();
  const open: Attachment<HTMLDialogElement> = (dialog) => {
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  };
</script>

<!-- The backdrop belongs to the dialog element, its content to the div. -->
<dialog
  {@attach open}
  aria-labelledby={titleId}
  oncancel={(event) => {
    event.preventDefault();
    onclose();
  }}
  onclick={(event) => {
    if (event.target === event.currentTarget) onclose();
  }}
>
  <div class="content">
    <header>
      <h2 id={titleId}>{title}</h2>
      <button class="icon-button" aria-label="Fermer" onclick={onclose}>
        <Icon name="close" />
      </button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    width: min(100%, 32rem);
    max-width: none;
    max-height: 90dvh;
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-radius: 1.25rem 1.25rem 0 0;
    background: var(--paper);
    color: var(--ink);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 50%);
  }

  .content {
    display: grid;
    gap: 1rem;
    padding: 1rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  @media (min-width: 40rem) {
    dialog {
      margin: auto;
      border-radius: 1.25rem;
    }
  }
</style>
