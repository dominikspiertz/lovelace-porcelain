import { describe, expect, it } from 'bun:test'
import { createConfigForm, localizeRow } from './editor'
import type { Name } from './schemas.types'

describe('editor', () => {
  describe('createConfigForm', () => {
    it.each<[string, Name | undefined]>([
      ['no name', undefined],
      ['a text', 'Kettle'],
      ["a part of Home Assistant's own names", { type: 'device' }],
    ])('edits %s in the form', (_, name) => {
      const openForm = () => createConfigForm().assertConfig({ name })
      expect(openForm).not.toThrow()
    })

    it('leaves one name per language to the YAML editor', () => {
      const openForm = () => createConfigForm().assertConfig({ name: { de: 'Büro', en: 'Office' } })
      expect(openForm).toThrow('name holds one text per language')
    })
  })

  describe('localizeRow', () => {
    it.each([
      ['names the view of a row', 'device_views.fields.view.overview_label', 'dial', 'Dial'],
      ['leaves an unknown view as it is', 'device_views.fields.view.overview_label', 'lamp', ''],
      ['leaves the device to Home Assistant', 'device_views.fields.entity.overview_label', '', ''],
    ])('%s', (_, key, value, expected) => {
      const result = localizeRow(key, { value })

      expect(result).toBe(expected)
    })

    it('leaves the label of a field as it is', () => {
      const result = localizeRow('device_views.fields.view.name')

      expect(result).toBe('')
    })
  })
})
