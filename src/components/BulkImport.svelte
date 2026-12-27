<script lang="ts" module>
  // A web page gets one photo each time it opens the system camera.
  export const bulkAdvice =
    "Prends-les avec l’app Appareil photo, puis importe-les d’un coup. Elles resteront aussi dans ta galerie.";
</script>

<script lang="ts">
  // The quickest way to add many photos to an album.
  import AddButton from "./AddButton.svelte";

  let { albumId, onadded }: { albumId: string; onadded?: () => void } =
    $props();
</script>

<section>
  <p>
    <strong>Beaucoup de photos à prendre&nbsp;?</strong>
    <span class="muted small">{bulkAdvice}</span>
  </p>
  <AddButton
    source="import"
    look="row"
    {albumId}
    label="Importer plusieurs photos"
    {onadded}
  />
</section>

<style>
  section {
    display: grid;
    gap: 0.75rem;
    width: 100%;
    padding: 1rem;
    border-radius: var(--radius-group);
    background: var(--fill);
    color: var(--ink);
    text-align: left;
  }

  p {
    display: grid;
    gap: 0.2rem;
  }

  section > :global(.button) {
    background: var(--paper);
  }
</style>
