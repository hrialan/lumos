<script lang="ts">
  // The other ways to add something, behind the "+" button.
  import AddButton from "./AddButton.svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";

  let {
    albums = false,
    onalbum,
    onclose,
  }: {
    /** Adds a link to the albums, where the navigation is not shown. */
    albums?: boolean;
    onalbum: () => void;
    onclose: () => void;
  } = $props();
</script>

<Sheet title="Ajouter" {onclose}>
  <!-- It must stay in the page until the picker answers, hence onfinish. -->
  <AddButton
    source="import"
    look="row"
    label="Importer des photos"
    onfinish={onclose}
  />
  <button class="button" onclick={onalbum}>
    <Icon name="albums" /> Nouvel album
  </button>
  {#if albums}
    <a class="button" href="#/albums"><Icon name="next" /> Voir les albums</a>
  {/if}
</Sheet>
