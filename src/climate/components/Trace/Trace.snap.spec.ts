import { describe, expect, it } from 'bun:test'
import { prettyDOM } from '@testing-library/dom'
import { Trace } from './Trace'

describe('<porcelain-trace>', () => {
  const cool = { high: 20, low: 18, mean: 19 }
  const warm = { high: 22, low: 20, mean: 21 }

  it('draws a curve that is interrupted where a reading is missing', async () => {
    const trace = new Trace()
    trace.readings = [cool, warm, undefined, cool]
    trace.span = 4
    document.body.append(trace)
    await trace.updateComplete

    const drawing = prettyDOM(trace.shadowRoot?.firstElementChild ?? undefined, 5000, {
      highlight: false,
    })

    expect(drawing).toMatchInlineSnapshot(`
      "<svg
        aria-hidden="true"
        class="pc-trace"
        preserveAspectRatio="none"
        viewBox="0 0 100 48"
      >
        
              
        
              
        <path
          class="pc-trace__line"
          d="M12.5,33.5L37.5,14.5M87.5,33.5h0.01"
          stroke="currentColor"
        />
        
              
        
                    
        <path
          class="pc-trace__line pc-trace__line--newest"
          d="M87.5 33.5h0.01"
        />
        
                  
        
            
      </svg>"
    `)
  })

  it('draws one stroke per day', async () => {
    const trace = new Trace()
    trace.isDaily = true
    trace.readings = [cool, undefined, warm]
    trace.span = 4
    document.body.append(trace)
    await trace.updateComplete

    const drawing = prettyDOM(trace.shadowRoot?.firstElementChild ?? undefined, 5000, {
      highlight: false,
    })

    expect(drawing).toMatchInlineSnapshot(`
      "<svg
        aria-hidden="true"
        class="pc-trace pc-trace--daily"
        preserveAspectRatio="none"
        viewBox="0 0 100 48"
      >
        
              
        
              
        <path
          class="pc-trace__line"
          d="M16.666666666666664 24V43h0.01M83.33333333333334 5V24h0.01"
          stroke="currentColor"
        />
        
              
        
            
      </svg>"
    `)
  })

  it('draws the limit and colors what is beyond it', async () => {
    const trace = new Trace()
    trace.isLimitShown = true
    trace.limit = 60

    trace.readings = [
      { high: 55, low: 45, mean: 50 },
      { high: 75, low: 65, mean: 70 },
    ]

    trace.span = 30
    document.body.append(trace)
    await trace.updateComplete

    const drawing = prettyDOM(trace.shadowRoot?.firstElementChild ?? undefined, 5000, {
      highlight: false,
    })

    expect(drawing).toMatchInlineSnapshot(`
      "<svg
        aria-hidden="true"
        class="pc-trace"
        preserveAspectRatio="none"
        viewBox="0 0 100 48"
      >
        
              
        <path
          class="pc-trace__line pc-trace__line--limit"
          d="M0 24H100"
        />
        
              
        
              
        <clippath
          id="level-0"
        >
          
                
          <rect
            height="59.333333333333336"
            width="300"
            x="-100"
            y="-48"
          />
          
              
        </clippath>
        
              
        <path
          class="pc-trace__line"
          clip-path="url(#level-0)"
          d="M25,36.667L75,11.333"
          data-level="danger"
          stroke="currentColor"
        />
        
            
        
              
        <clippath
          id="level-1"
        >
          
                
          <rect
            height="12.666666666666666"
            width="300"
            x="-100"
            y="11.333333333333334"
          />
          
              
        </clippath>
        
              
        <path
          class="pc-trace__line"
          clip-path="url(#level-1)"
          d="M25,36.667L75,11.333"
          data-level="warning"
          stroke="currentColor"
        />
        
            
        
              
        <clippath
          id="level-2"
        >
          
                
          <rect
            height="25.33333333333333"
            width="300"
            x="-100"
            y="24"
          />
          
              
        </clippath>
        
              
        <path
          class="pc-trace__line"
          clip-path="url(#level-2)"
          d="M25,36.667L75,11.333"
          data-level="normal"
          stroke="currentColor"
        />
        
            
        
              
        <clippath
          id="level-3"
        >
          
                
          <rect
            height="12.666666666666671"
            width="300"
            x="-100"
            y="49.33333333333333"
          />
          
              
        </clippath>
        
              
        <path
          class="pc-trace__line"
          clip-path="url(#level-3)"
          d="M25,36.667L75,11.333"
          data-level="warning"
          stroke="currentColor"
        />
        
            
        
              
        <clippath
          id="level-4"
        >
          
                
          <rect
            height="34"
            width="300"
            x="-100"
            y="62"
          />
          
              
        </clippath>
        
              
        <path
          class="pc-trace__line"
          clip-path="url(#level-4)"
          d="M25,36.667L75,11.333"
          data-level="danger"
          stroke="currentColor"
        />
        
            
        
              
        
                    
        <path
          class="pc-trace__line pc-trace__line--newest"
          d="M75 11.333333333333334h0.01"
        />
        
                  
        
            
      </svg>"
    `)
  })
})
