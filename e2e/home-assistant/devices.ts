/**
 * One device of every kind that a card treats differently. They are made up in integration/, stand on
 * the page "All kinds" of the test home, and the tests take them from here. A test that changes one
 * holds a lock with its `entity`, because all browsers share them.
 *
 * `listed` is how Home Assistant names the device where one chooses an entity, and `views` are the
 * ones that Porcelain can show it in.
 */
export const devices = {
  colorLamp: {
    entity: 'light.bedroom_strip',
    listed: 'LED strip Bedroom',
    name: 'LED strip',
    room: 'Bedroom',
    views: ['Switch', 'Slider', 'Dial'],
  },
  dimLamp: {
    entity: 'light.kitchen_ceiling',
    listed: 'Ceiling light Kitchen',
    name: 'Ceiling light',
    room: 'Kitchen',
    views: ['Switch', 'Slider'],
  },
  plainLamp: {
    entity: 'light.hallway_wall',
    listed: 'Wall light Hallway',
    name: 'Wall light',
    room: 'Hallway',
    views: ['Switch'],
  },
  plug: {
    entity: 'switch.thermomix',
    listed: 'Thermomix Kitchen',
    name: 'Thermomix',
    room: 'Kitchen',
    views: ['Switch'],
  },
  sensor: {
    entity: 'sensor.office_temperature',
    // The picker names the reading first, then the room and the device.
    listed: 'Temperature Office ▸ Climate sensor',
    name: 'Climate sensor Temperature',
    room: 'Office',
    views: [],
  },
  unavailableLamp: {
    entity: 'light.dining_room_sideboard',
    listed: 'Sideboard lamp Dining Room',
    name: 'Sideboard lamp',
    room: 'Dining Room',
    views: ['Switch', 'Slider', 'Dial'],
  },
  whiteLamp: {
    entity: 'light.living_room_floor',
    listed: 'Floor lamp Living Room',
    name: 'Floor lamp',
    room: 'Living Room',
    views: ['Switch', 'Slider', 'Dial'],
  },
} as const

/**
 * Stands in no room and has views of its own, so it is not one of the devices above.
 */
export const weather = { entity: 'weather.home', name: 'Home' } as const
