<script setup lang="ts">
import { ref, useId } from 'vue'

defineProps<{
  overlayRoot: HTMLElement
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const popoverId = useId()

function openDialog(): void {
  dialog.value?.showModal()
}

function closeDialog(): void {
  dialog.value?.close()
}
</script>

<template>
  <section class="overlay-demo">
    <button type="button" class="overlay-demo__button" @click="openDialog">Abrir modal</button>

    <button type="button" class="overlay-demo__button" :popovertarget="popoverId">
      Abrir popover
    </button>

    <dialog ref="dialog" class="overlay-demo__dialog">
      <p>Modal del widget</p>
      <button type="button" class="overlay-demo__dialog-button" @click="closeDialog">
        Cerrar modal
      </button>
    </dialog>

    <div :id="popoverId" class="overlay-demo__popover" popover="auto">
      <p>Popover del widget</p>
    </div>

    <Teleport :to="overlayRoot">
      <p class="overlay-demo__teleport">Contenido teletransportado</p>
    </Teleport>
  </section>
</template>
