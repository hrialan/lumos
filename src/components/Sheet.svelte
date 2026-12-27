<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { toast } from "../lib/toast.svelte.ts";
  import Icon from "./Icon.svelte";

  let {
    title,
    onclose,
    media,
    children,
  }: {
    title: string;
    onclose: () => void;
    /** Shown above the title. */
    media?: Snippet;
    children: Snippet;
  } = $props();

  const titleId = $props.id();
  const open: Attachment<HTMLDialogElement> = (dialog) => {
    const opener = document.activeElement;
    toast.clear(); // an earlier message is not about this sheet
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
    // The cancellation of a file input bubbles up to here.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    onclose();
  }}
  onclick={(event) => {
    if (event.target === event.currentTarget) onclose();
  }}
>
  <div class="content">
    {@render media?.()}
    <header>
      <!-- Otherwise the close button opens with a focus ring. -->
      <!-- svelte-ignore a11y_autofocus -->
      <h2 id={titleId} tabindex="-1" autofocus>{title}</h2>
      <button class="icon-button" aria-label="Fermer" onclick={onclose}>
        <Icon name="close" />
      </button>
    </header>
    <!-- The toast is behind the dialog. -->
    {#if toast.message}<p class="message" role="alert">{toast.message}</p>{/if}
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
    border-radius: 2rem 2rem 0 0;
    background: var(--paper);
    color: var(--ink);
  }

  @media (prefers-reduced-motion: no-preference) {
    dialog {
      animation: rise 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    dialog::backdrop {
      animation: appear 0.2s ease-out;
    }
  }

  @keyframes rise {
    from {
      transform: translateY(min(100%, 12rem));
      opacity: 0;
    }
  }

  /* The backdrop alone does not separate two dark surfaces. */
  @media (prefers-color-scheme: dark) {
    dialog {
      box-shadow: 0 0 0 1px var(--edge);
    }
  }

  dialog::backdrop {
    background: rgb(4 12 32 / 50%);
  }

  .content {
    display: grid;
    gap: 1rem;
    padding: 1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  h2:focus {
    outline: none;
  }

  .message {
    padding: 0.75rem 1rem;
    border-radius: var(--radius);
    background: var(--ink);
    color: var(--paper);
  }

  @media (min-width: 40rem) {
    dialog {
      margin: auto;
      border-radius: 2rem;
    }
  }
</style>
