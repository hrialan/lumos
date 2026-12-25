<script lang="ts">
  import { isInstalled, mobileSystem } from "../lib/platform.ts";

  const system = isInstalled() ? null : mobileSystem();
</script>

{#if system}
  <section class="card" aria-label="Installer Lumos">
    <h2>Installer Lumos</h2>
    <ol>
      {#if system === "ios"}
        <li>Touche le bouton Partager de Safari, parfois rangé dans « … ».</li>
        <li>Choisis « Sur l’écran d’accueil », puis « Ajouter ».</li>
      {:else}
        <li>Ouvre le menu « ⋮ » du navigateur.</li>
        <li>Choisis « Ajouter à l’écran d’accueil ».</li>
      {/if}
      <li>Ouvre Lumos depuis sa nouvelle icône.</li>
    </ol>
    <p class="muted">
      Installe-la avant ta première photo : l’app installée a son propre
      stockage et n’affiche pas les photos prises dans le navigateur.
    </p>
  </section>
{/if}

<style>
  ol {
    margin: 0;
    padding-left: 1.25rem;
  }
</style>
