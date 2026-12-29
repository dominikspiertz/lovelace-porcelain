import { describe, expect, it } from 'bun:test'
import { createConfigForm } from './editor'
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
})
