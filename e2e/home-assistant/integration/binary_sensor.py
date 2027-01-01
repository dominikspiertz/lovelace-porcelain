"""Made-up contacts, of which one has gone silent."""

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import MadeUpEntity
from .model import PICTURES


class Contact(MadeUpEntity, BinarySensorEntity):
    """A contact that never changes."""

    def __init__(
        self,
        key: str,
        area: str | None,
        name: str,
        device_class: BinarySensorDeviceClass,
        *,
        is_on: bool | None = False,
    ) -> None:
        """Without a state it is unavailable."""
        super().__init__(f"binary_sensor.{key}", area, name)
        self._attr_available = is_on is not None
        self._attr_device_class = device_class
        self._attr_is_on = is_on

        # Its device says what it is, so the name does not repeat it.
        if device_class is BinarySensorDeviceClass.MOISTURE:
            self._attr_name = None


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all contacts."""
    kinds = BinarySensorDeviceClass
    async_add_entities(
        [
            Contact("bedroom_window", "Bedroom", "Window contact", kinds.WINDOW),
            Contact("bridge", None, "Radio bridge", kinds.CONNECTIVITY, is_on=True),
            Contact("hallway_motion", "Hallway", "Motion sensor", kinds.MOTION, is_on=None),
            Contact("living_room_window", "Living Room", "Window contact", kinds.WINDOW),
        ]
    )

    if PICTURES:
        async_add_entities(
            [Contact("bathroom_leak", "Bathroom", "Leak sensor", kinds.MOISTURE, is_on=True)]
        )
