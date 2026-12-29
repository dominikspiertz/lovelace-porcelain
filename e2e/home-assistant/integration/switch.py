"""Made-up sockets."""

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import MadeUpEntity


class Socket(MadeUpEntity, SwitchEntity):
    """A socket named after what is plugged into it."""

    _attr_name = None

    def __init__(self, key: str, area: str, name: str, icon: str, *, is_on: bool = False) -> None:
        """Start on or off."""
        super().__init__(f"switch.{key}", area, name)
        self._attr_icon = f"mdi:{icon}"
        self._attr_is_on = is_on

    def turn_off(self, **_: Any) -> None:
        """Turn off."""
        self._attr_is_on = False
        self.schedule_update_ha_state()

    def turn_on(self, **_: Any) -> None:
        """Turn on."""
        self._attr_is_on = True
        self.schedule_update_ha_state()


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all sockets."""
    lights = "string-lights"
    async_add_entities(
        [
            Socket("dining_room_fairy_lights", "Dining Room", "Fairy lights", lights, is_on=True),
            Socket("gaming_pc", "Office", "Gaming PC", "desktop-tower-monitor", is_on=True),
            Socket("kitchen_fairy_lights", "Kitchen", "Fairy lights", lights),
            Socket("kitchen_water_cooker", "Kitchen", "Kettle", "kettle-outline"),
            Socket("thermomix", "Kitchen", "Thermomix", "blender-outline"),
            Socket("toaster", "Kitchen", "Toaster", "toaster"),
            Socket("waterboiler", "Kitchen", "Water boiler", "water-boiler"),
        ]
    )
