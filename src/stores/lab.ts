/** Progress of the Simulation Lab scenarios (persisted). Scenario records are tagged LAB-A … LAB-D in the warehouse store. */
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { loadPref, savePref } from '@/services/storage'

export interface ScenarioState {
  step: number
  data: Record<string, string>
}

export const useLabStore = defineStore('lab', () => {
  const scenarios = ref<Record<string, ScenarioState>>(loadPref('lab', {}))
  watch(scenarios, (v) => savePref('lab', v), { deep: true })

  function get(id: string): ScenarioState {
    if (!scenarios.value[id]) scenarios.value[id] = { step: 0, data: {} }
    return scenarios.value[id]
  }
  /** Resets in place so components holding the scenario object stay in sync. */
  function reset(id: string) {
    const s = get(id)
    s.step = 0
    s.data = {}
  }
  function resetAll() {
    Object.keys(scenarios.value).forEach(reset)
  }
  return { scenarios, get, reset, resetAll }
})
