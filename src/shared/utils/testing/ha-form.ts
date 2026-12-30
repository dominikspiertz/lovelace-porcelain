import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import type { Field } from '../editor.types'
import type { SelectSelector } from './ha-form.types'

declare global {
  interface HTMLElementTagNameMap {
    'ha-form': HaForm
  }
}

/**
 * Stands in for Home Assistant's form, which exists only in its frontend: one labelled control per
 * field, and a `value-changed` event with all values. A choice of one is a list, a field for several
 * takes them comma-separated, and a repeated one takes JSON.
 */
@customElement('ha-form')
export class HaForm extends LitElement {
  @property({ attribute: false }) computeLabel: (field: Field) => string | undefined = () =>
    undefined
  @property({ attribute: false }) data: Record<string, unknown> = {}
  @property({ attribute: false }) schema: Field[] = []

  #change({ name, selector = {} }: Field, text: string): void {
    const kind = JSON.stringify(selector)
    const isList = kind.includes('"multiple":true')
    const items = text.split(',').filter(Boolean)
    const value = 'object' in selector ? JSON.parse(text || '[]') : isList ? items : text
    fireEvent(this, 'value-changed', { value: { ...this.data, [name]: value } })
  }

  #renderControl(field: Field): TemplateResult {
    const selector = field.selector ?? {}
    const { select } = selector as { select?: SelectSelector }
    const value = this.data[field.name]
    const onChange = ({ target }: Event) =>
      (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) &&
      this.#change(field, target.value)

    if (select && !select.multiple) {
      return html`
        <select @change=${onChange}>
          ${select.options.map(
            option => html`
              <option value=${option.value} ?selected=${option.value === value}>${option.label}</option>
            `
          )}
        </select>
      `
    }

    const text = 'object' in selector ? JSON.stringify(value) : value

    return html`<input .value=${`${text ?? ''}`} @change=${onChange} />`
  }

  protected override render(): TemplateResult[] {
    return this.schema.map(field => {
      const label = this.computeLabel(field) ?? field.name

      return field.type === 'constant'
        ? html`<p>${label}</p>`
        : html`<label>${label} ${this.#renderControl(field)}</label>`
    })
  }
}
