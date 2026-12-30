import { clsx } from 'clsx'
import { fireEvent } from 'custom-card-helpers'
import { range } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { SVGTemplateResult, TemplateResult } from 'lit'
import { html, nothing, svg } from 'lit'
import { customElement, query, state } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { Card } from '../../../shared/components/Card/Card'
import type { CardChanges, GridOptions } from '../../../shared/components/Card/Card.types'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import type { Stat } from '../../../shared/components/Stats/Stats.types'
import { t } from '../../../shared/i18n/i18n'
import { createConfigForm, nameField } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample, isReachable } from '../../../shared/utils/entities'
import { emptyValue, formatName, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { findLightModes } from '../../../shared/utils/light-modes'
import type { LightMode, Range } from '../../../shared/utils/light-modes.types'
import { LightModeId, LightUnit } from '../../../shared/utils/light-modes.types'
import { moveByKey } from '../../../shared/utils/slider'
import { kelvinToRgb } from '../../utils/kelvin'
import { followDrag, pointToRatio, toPoint, toRatio, toValue } from '../../utils/scale'
import css, { styles } from './Dial.css'
import { dialSchema } from './Dial.schema'
import type { DialConfig } from './Dial.types'
import '../../../shared/components/Reading/Reading'
import '../../../shared/components/Segments/Segments'
import '../../../shared/components/Stats/Stats'
import '../Switch/Switch'

const tickCount = 61

const fullTurn = 360

/**
 * The stylesheet makes the color of a hue from this variable.
 */
const toHueStyle = (hue: number) => styleMap({ '--pc-hue': String(hue) })

const toKelvinStyle = (at: number, scale: Range) =>
  styleMap({ '--pc-kelvin-color': `rgb(${kelvinToRgb(toValue(at, scale)).join(' ')})` })

/**
 * How far from the middle the ticks begin and end, and where the dot moves, in units of the drawing.
 */
const radius = { dot: 106.5, tick: 120, tickEnd: 130, tickLit: 116 }

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-dial': Dial
  }
}

@customElement('porcelain-dial')
export class Dial extends Card<DialConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = dialSchema
  protected override readonly cardSize = 9
  protected override readonly gridOptions: GridOptions = {
    columns: 12,
    min_columns: 9,
    rows: 'auto',
  }
  @state() private modeId: LightModeId = LightModeId.Warmth
  /**
   * What the person chose, shown until the lamp reports its new state.
   */
  @state() private chosenValue?: number
  @state() private isWhiteChosen = false
  #isAdjusting = false
  @query('[role=slider]') private readonly scale?: HTMLElement

  static getConfigForm(): ConfigForm {
    return createConfigForm(
      { name: 'entity', required: true, selector: { entity: { filter: { domain: 'light' } } } },
      nameField
    )
  }

  static getStubConfig(hass: Hass): Pick<DialConfig, 'entity'> {
    return { entity: findExample(hass, 'light') }
  }

  protected override get entityIds(): string[] {
    const { entity, stats } = this.config

    return [entity, ...stats.map(stat => stat.entity)]
  }

  protected override willUpdate(changed: CardChanges<DialConfig>): void {
    super.willUpdate(changed)
    const previous = changed.get('hass')?.states[this.config.entity]
    const isReported = previous && previous !== this.#lamp

    if ((changed.has('config') || isReported) && !this.#isAdjusting) {
      this.chosenValue = undefined
      this.isWhiteChosen = false
    }
  }

  get #lamp(): HassEntityState | undefined {
    return this.hass.states[this.config.entity]
  }

  get #mode(): LightMode | undefined {
    const modes = findLightModes(this.#lamp)

    return modes.find(({ id }) => id === this.modeId) ?? modes[0]
  }

  /**
   * Nothing while the lamp is not reachable: an old value would look like the current one.
   */
  get #value(): number | undefined {
    const reported = this.isWhiteChosen ? undefined : this.#mode?.value

    return isReachable(this.#lamp) ? (this.chosenValue ?? reported) : undefined
  }

  get #ratio(): number | undefined {
    const value = this.#value

    return this.#mode && value !== undefined ? toRatio(value, this.#mode.range) : undefined
  }

  #choose(ratio: number): void {
    if (this.#mode && isReachable(this.#lamp)) {
      this.#isAdjusting = true
      this.isWhiteChosen = false
      this.chosenValue = toValue(ratio, this.#mode.range)
    }
  }

  #commit(): void {
    if (this.#isAdjusting && this.#mode && this.chosenValue !== undefined) {
      this.#isAdjusting = false
      this.#callLight('turn_on', this.#mode.write(this.chosenValue))
    }
  }

  #discard(): void {
    this.#isAdjusting = false
    this.chosenValue = undefined
    this.isWhiteChosen = false
  }

  #chooseWhite(data: object): void {
    this.#discard()
    this.isWhiteChosen = true
    this.#callLight('turn_on', data)
  }

  #callLight(service: string, data?: object): void {
    // Home Assistant shows the error itself, the card only goes back to what the lamp reports.
    this.hass
      .callService('light', service, { ...data, entity_id: this.config.entity })
      .catch(() => this.#discard())
  }

  #selectMode(id: LightModeId): void {
    this.modeId = id
    this.#discard()
  }

  #onKeyDown(event: KeyboardEvent): void {
    const ratio = moveByKey(event.key, this.#ratio ?? 0, { max: 1, page: 0.2, step: 0.05 })

    // The start of the scale is 0.
    if (ratio !== undefined) {
      event.preventDefault()
      this.#choose(ratio)
    }
  }

  #onPointerDown(event: PointerEvent): void {
    // On a phone the knob belongs to scrolling the page, only the ring around it sets the lamp.
    const isOnRing = event.target instanceof SVGElement

    if (event.button === 0 && (event.pointerType === 'mouse' || isOnRing)) {
      this.scale?.setPointerCapture(event.pointerId)
      this.#choose(this.#readPointer(event))
    }
  }

  #onPointerMove(event: PointerEvent): void {
    if (this.#isAdjusting && this.scale?.hasPointerCapture(event.pointerId)) {
      this.#choose(followDrag(this.#ratio ?? 0, this.#readPointer(event)))
    }
  }

  #readPointer({ clientX, clientY }: PointerEvent): number {
    const { height, left, top, width } = this.scale?.getBoundingClientRect() ?? new DOMRect()

    return pointToRatio(clientX - left - width / 2, clientY - top - height / 2)
  }

  #renderTicks({ id, range: scale }: LightMode): SVGTemplateResult[] {
    // The scales of color and warmth show each value at its place, the others fill up to the value.
    const isHue = id === LightModeId.Color
    const isKelvin = id === LightModeId.Warmth
    const lit = isHue || isKelvin ? -1 : (this.#ratio ?? -1)

    return range(tickCount).map(index => {
      const at = index / (tickCount - 1)
      const from = toPoint(at, at <= lit ? radius.tickLit : radius.tick)
      const to = toPoint(at, radius.tickEnd)
      const tone = isHue ? toHueStyle(at * fullTurn) : isKelvin && toKelvinStyle(at, scale)

      return svg`
        <line
          class=${clsx(css.dialTick, at <= lit && css.dialTickLit, isHue && css.dialTickHue, isKelvin && css.dialTickKelvin)}
          style=${tone || nothing}
          x1=${from.x} y1=${from.y} x2=${to.x} y2=${to.y}
        />
      `
    })
  }

  #renderWhite(write: NonNullable<LightMode['writeWhite']>, isPressed: boolean): TemplateResult {
    return html`
      <button
        type="button"
        class=${css.dialWhite}
        aria-label=${t('white')}
        aria-pressed=${isPressed}
        ?disabled=${!isReachable(this.#lamp)}
        @click=${() => this.#chooseWhite(write())}
      ></button>
    `
  }

  #renderKnob(id: LightModeId, unitText: string, tone?: string): TemplateResult {
    const value = this.#value
    const isColor = id === LightModeId.Color
    const isEmpty = value === undefined && !tone
    // The degree sign stands outside the flow, so that the digits alone are centered.
    const sign = isColor && value !== undefined ? LightUnit.Degrees : nothing

    return html`
      <div class=${css.dialKnob}>
        <div class=${css.dialFace}>
          <output class=${clsx(css.dialValue, tone && css.dialValueWord)} data-level=${isEmpty ? 'muted' : nothing} data-sign=${sign}>${tone ?? value ?? emptyValue}</output>
          <small>${isColor ? t(id) : unitText}</small>
        </div>
      </div>
    `
  }

  #renderScale(mode: LightMode): TemplateResult {
    const {
      id,
      isWhite,
      range: { inverted, max, min },
      unit,
      writeWhite,
    } = mode
    const value = this.#value
    const dot = toPoint(this.#ratio ?? 0, radius.dot)
    const unitText = unit === LightUnit.Percent ? t('percent') : unit
    // A degree sign stands against its number, a word does not.
    const valueText = unit === LightUnit.Degrees ? `${value}${unit}` : `${value} ${unitText}`
    // A slider announces a rising position, the text beside it carries the real value.
    const position = inverted && value !== undefined ? max + min - value : value
    const isDisabled = !isReachable(this.#lamp)
    const isKnown = value !== undefined
    // A dash alone would look broken, so the knob names what the lamp shows instead of a hue.
    const tone = !isKnown && (isWhite || this.isWhiteChosen) ? t('white') : undefined

    return html`
      ${writeWhite ? this.#renderWhite(writeWhite, !!tone) : nothing}
      <div
        class=${css.dialScale}
        role="slider"
        tabindex=${isDisabled ? -1 : 0}
        aria-disabled=${isDisabled}
        aria-label=${t(id)}
        aria-valuemin=${min}
        aria-valuemax=${max}
        aria-valuenow=${position ?? min}
        aria-valuetext=${isKnown ? valueText : (tone ?? formatState(this.hass, this.#lamp))}
        @blur=${this.#commit}
        @keydown=${this.#onKeyDown}
        @keyup=${this.#commit}
        @pointercancel=${this.#discard}
        @pointerdown=${this.#onPointerDown}
        @pointermove=${this.#onPointerMove}
        @pointerup=${this.#commit}
      >
        <svg class=${css.dialRing} viewBox="-135 -135 270 270" aria-hidden="true">
          ${this.#renderTicks(mode)}
          ${isKnown ? svg`<circle cx=${dot.x} cy=${dot.y} r="4" />` : nothing}
        </svg>
        ${this.#renderKnob(id, unitText, tone)}
      </div>
    `
  }

  #createStat({ entity: entityId, name }: DialConfig['stats'][number]): Stat {
    const entity = this.hass.states[entityId]
    const text = formatState(this.hass, entity)

    return {
      label: formatName(this.hass, entity, name, entityId),
      value:
        isReachable(entity) && entity.state !== 'unknown'
          ? html`<porcelain-reading .entity=${entity} .text=${text}></porcelain-reading>`
          : emptyValue,
    }
  }

  protected override render(): TemplateResult {
    const { entity: entityId, name, stats } = this.config
    const lamp = this.#lamp
    const mode = this.#mode
    const modes = findLightModes(lamp)
    const isOn = lamp?.state === 'on'
    const title = formatName(this.hass, lamp, name, entityId)

    return html`
      <ha-card
        class=${clsx(css.dial, !isOn && css.dialOff, !isReachable(lamp) && css.dialUnavailable)}
      >
        <header class=${css.dialHeader}>
          <h1 class=${css.dialName}>
            <button type="button" class=${css.dialOpen} ?disabled=${!lamp} @click=${() => fireEvent(this, 'hass-more-info', { entityId })}>
              ${title}
            </button>
          </h1>
          <small>${formatState(this.hass, lamp)}</small>
          ${
            isReachable(lamp)
              ? html`
                <porcelain-switch
                  .isOn=${isOn}
                  .label=${title}
                  @click=${() => this.#callLight(isOn ? 'turn_off' : 'turn_on')}
                ></porcelain-switch>
              `
              : nothing
          }
        </header>
        ${
          modes.length > 1
            ? html`
              <porcelain-segments
                class=${css.dialModes}
                .disabled=${!isReachable(lamp)}
                .label=${title}
                .options=${modes.map(({ id }) => id)}
                .selected=${mode?.id}
                @segment=${({ detail }: SegmentEvent<LightModeId>) => this.#selectMode(detail)}
              ></porcelain-segments>
            `
            : nothing
        }
        ${mode ? this.#renderScale(mode) : nothing}
        ${
          stats.length > 0
            ? html`<porcelain-stats class=${css.dialStats} .stats=${stats.map(stat => this.#createStat(stat))}></porcelain-stats>`
            : nothing
        }
      </ha-card>
    `
  }
}
