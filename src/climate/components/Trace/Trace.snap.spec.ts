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
        
              
        
            
        <lineargradient
          gradientUnits="userSpaceOnUse"
          id="levels"
          x1="0"
          x2="0"
          y1="0"
          y2="48"
        >
          
              
          
                  
          <stop
            class="pc-trace__border"
            data-level="danger"
            offset="0"
          />
          
                  
          <stop
            class="pc-trace__border"
            data-level="danger"
            offset="0.23611111111111113"
          />
          
                
          
                  
          <stop
            class="pc-trace__border"
            data-level="warning"
            offset="0.23611111111111113"
          />
          
                  
          <stop
            class="pc-trace__border"
            data-level="warning"
            offset="0.5"
          />
          
                
          
                  
          <stop
            class="pc-trace__border"
            data-level="normal"
            offset="0.5"
          />
          
                  
          <stop
            class="pc-trace__border"
            data-level="normal"
            offset="1"
          />
          
                
          
                  
          <stop
            class="pc-trace__border"
            data-level="warning"
            offset="1"
          />
          
                  
          <stop
            class="pc-trace__border"
            data-level="warning"
            offset="1"
          />
          
                
          
                  
          <stop
            class="pc-trace__border"
            data-level="danger"
            offset="1"
          />
          
                  
          <stop
            class="pc-trace__border"
            data-level="danger"
            offset="1"
          />
          
                
          
            
        </lineargradient>
        
          
        
              
        <path
          class="pc-trace__line pc-trace__line--limit"
          d="M0 24H100"
        />
        
              
        <path
          class="pc-trace__line"
          d="M25,36.667L75,11.333"
          stroke="url(#levels)"
        />
        
              
        
                    
        <path
          class="pc-trace__line pc-trace__line--newest"
          d="M75 11.333333333333334h0.01"
        />
        
                  
        
            
      </svg>"
    `)
  })
})
