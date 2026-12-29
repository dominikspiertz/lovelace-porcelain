import { describe, expect, it } from 'bun:test'
import { prettyDOM } from '@testing-library/dom'
import { Bars } from './Bars'

describe('<porcelain-bars>', () => {
  it('measures every bar and the average against the highest', async () => {
    const bars = new Bars()
    bars.average = 5
    bars.values = [10, undefined, 0, 2.5]
    document.body.append(bars)
    await bars.updateComplete

    const drawing = prettyDOM(bars.shadowRoot?.firstElementChild ?? undefined, 5000, {
      highlight: false,
    })

    expect(drawing).toMatchInlineSnapshot(`
      "<div
        aria-hidden="true"
        class="pc-bars"
      >
        
              
        
                  
        <span
          class="pc-bars__bar"
          style="block-size:100%;"
        />
        
                
        
                  
        <span
          class="pc-bars__bar pc-bars__bar--gap"
          style="block-size:0%;"
        />
        
                
        
                  
        <span
          class="pc-bars__bar"
          style="block-size:0%;"
        />
        
                
        
                  
        <span
          class="pc-bars__bar pc-bars__bar--recent"
          style="block-size:25%;"
        />
        
                
        
              
        
                    
        <span
          class="pc-bars__average"
          style="inset-block-end:50%;"
        />
        
                  
        
            
      </div>"
    `)
  })

  it('marks the bar that a person points at', async () => {
    const bars = new Bars()
    bars.index = 0
    bars.values = [10, 5]
    document.body.append(bars)
    await bars.updateComplete

    const drawing = prettyDOM(bars.shadowRoot?.firstElementChild ?? undefined, 5000, {
      highlight: false,
    })

    expect(drawing).toMatchInlineSnapshot(`
      "<div
        aria-hidden="true"
        class="pc-bars"
      >
        
              
        
                  
        <span
          class="pc-bars__bar pc-bars__bar--shown"
          style="block-size:100%;"
        />
        
                
        
                  
        <span
          class="pc-bars__bar pc-bars__bar--recent"
          style="block-size:50%;"
        />
        
                
        
              
        
            
      </div>"
    `)
  })
})
