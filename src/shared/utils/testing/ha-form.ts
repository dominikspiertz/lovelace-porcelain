import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import type { Field } from '../editor.types'

declare global {
  interface HTMLElementTagNameMap {
    'ha-form': HaForm
  }
}

/**
 * Stands in for Home Assistant's form, which exists only in its frontend: one labelled text box per
 * field, and a `value-changed` event with all values. A field for several takes them comma-separated.
 */
@customElement('ha-form')
export class HaForm extends LitElement {
  @property({ attribute: false }) computeLabel: (field: Field) => string | undefined = () =>
    undefined
  @property({ attribute: false }) data: Record<string, unknown> = {}
  @property({ attribute: false }) schema: Field[] = []

  #change({ name, selector }: Field, text: string): void {
    const isList = JSON.stringify(selector).includes('"multiple":true')
    const value = isList ? text.split(',').filter(Boolean) : text
    fireEvent(this, 'value-changed', { value: { ...this.data, [name]: value } })
  }

  protected override render(): TemplateResult[] {
    return this.schema.map(
      field => html`
        <label>
          ${this.computeLabel(field) ?? field.name}
          <input
            .value=${`${this.data[field.name] ?? ''}`}
            @change=${({ target }: Event) =>
              target instanceof HTMLInputElement && this.#change(field, target.value)}
          />
        </label>
      `
    )
  }
}
