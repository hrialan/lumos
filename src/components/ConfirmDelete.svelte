<script lang="ts">
  import Sheet from "./Sheet.svelte";

  let {
    title,
    message,
    onconfirm,
    onclose,
  }: {
    title: string;
    message: string;
    onconfirm: () => void;
    onclose: () => void;
  } = $props();
</script>

<Sheet {title} {onclose}>
  <p>{message}</p>
  <div class="actions">
    <button class="button" onclick={onclose}>Annuler</button>
    <button class="button danger" onclick={onconfirm}>Supprimer</button>
  </div>
</Sheet>

<style>
  .button {
    flex: 1;
  }
</style>
