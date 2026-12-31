import { describe, expect, it, spyOn } from 'bun:test'
import { fetchPreferences, recallPreferences } from './energy-preferences'
import { createTestHass } from './testing/hass.fixtures'

describe('energy-preferences', () => {
  const first = { device_consumption: [{ stat_consumption: 'sensor.a' }] }
  const second = { device_consumption: [{ stat_consumption: 'sensor.b' }] }

  describe('fetchPreferences', () => {
    it('asks once for all that want to know at the same moment', async () => {
      const hass = createTestHass()
      const result = spyOn(hass, 'callWS').mockResolvedValue(first)

      await Promise.all([fetchPreferences(hass), fetchPreferences(hass)])

      expect(result).toHaveBeenCalledTimes(1)
    })

    it('asks again later, since the settings can change', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockResolvedValueOnce(first).mockResolvedValueOnce(second)

      await fetchPreferences(hass)
      const result = await fetchPreferences(hass)

      expect(result).toEqual(second)
    })

    it('is empty before the energy dashboard is set up', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockRejectedValue({ code: 'not_found' })

      const result = await fetchPreferences(hass)

      expect(result).toEqual({})
    })

    it('asks again after a failure', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('broken')).mockResolvedValueOnce(first)

      await fetchPreferences(hass).catch(() => undefined)
      const result = await fetchPreferences(hass)

      expect(result).toEqual(first)
    })
  })

  describe('recallPreferences', () => {
    it('repeats what is known without a question', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockResolvedValueOnce(first).mockResolvedValueOnce(second)

      await fetchPreferences(hass)
      const result = await recallPreferences(hass)

      expect(result).toEqual(first)
    })

    it('asks when nothing is known', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockResolvedValueOnce(first)

      const result = await recallPreferences(hass)

      expect(result).toEqual(first)
    })
  })
})
