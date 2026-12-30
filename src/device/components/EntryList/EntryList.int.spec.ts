import { describe, expect, it } from 'bun:test'
import { EntryList } from './EntryList'

describe('<porcelain-entry-list>', () => {
  it('counts one column before it is drawn', () => {
    const result = new EntryList().countColumns()

    expect(result).toBe(1)
  })

  it('counts the columns of its grid', async () => {
    const list = document.createElement('porcelain-entry-list')
    document.body.append(list)
    await list.updateComplete
    const grid = list.shadowRoot?.querySelector('ul')
    grid?.style.setProperty('grid-template-columns', '10px 10px 10px 0px')

    const result = list.countColumns()

    expect(result).toBe(4)
  })
})
