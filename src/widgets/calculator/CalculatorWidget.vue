<script setup lang="ts">
import { ref, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    initialValue?: number
  }>(),
  {
    initialValue: 0,
  },
)

const id = useId()

const firstNumber = ref(props.initialValue)
const secondNumber = ref(0)
const result = ref<number | null>(null)

function calculate(): void {
  result.value = firstNumber.value + secondNumber.value
}

function clear(): void {
  firstNumber.value = 0
  secondNumber.value = 0
  result.value = null
}
</script>

<template>
  <section class="calculator-widget">
    <h2 class="calculator-widget__title">Calculadora</h2>

    <div class="calculator-widget__form">
      <label :for="`${id}-first`">Primer número</label>
      <input
        :id="`${id}-first`"
        v-model.number="firstNumber"
        class="calculator-widget__input"
        type="number"
      />

      <label :for="`${id}-second`">Segundo número</label>
      <input
        :id="`${id}-second`"
        v-model.number="secondNumber"
        class="calculator-widget__input"
        type="number"
      />

      <button class="calculator-widget__button" type="button" @click="calculate">Sumar</button>
      <button class="calculator-widget__button" type="button" @click="clear">Limpiar</button>
    </div>

    <p v-if="result !== null" class="calculator-widget__result">Resultado: {{ result }}</p>
  </section>
</template>
