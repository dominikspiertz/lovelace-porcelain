import type { HassEntityState } from 'home-assistant-js-websocket'

export interface TestEntityInput
  extends Partial<Omit<HassEntityState, 'entity_id' | 'state'>>,
    Pick<HassEntityState, 'entity_id' | 'state'> {}
