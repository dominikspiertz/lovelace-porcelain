"""Made-up lamps."""

from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_COLOR_TEMP_KELVIN,
    ATTR_HS_COLOR,
    ColorMode,
    LightEntity,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import MadeUpEntity
from .model import PICTURES


class Lamp(MadeUpEntity, LightEntity):
    """A lamp that remembers what it was told until the next restart."""

    _attr_brightness = 180
    _attr_max_color_temp_kelvin = 4000
    _attr_min_color_temp_kelvin = 2200
    _attr_name = None

    def __init__(
        self,
        key: str,
        area: str,
        name: str,
        *,
        can_dim: bool = True,
        hs: tuple[float, float] | None = None,
        is_available: bool = True,
        is_on: bool = False,
        kelvin: int | None = None,
    ) -> None:
        """Without a color and without Kelvin it can only be dimmed, or not even that."""
        super().__init__(f"light.{key}", area, name)
        self._attr_available = is_available
        self._attr_color_mode = ColorMode.COLOR_TEMP if kelvin else ColorMode.BRIGHTNESS
        self._attr_color_temp_kelvin = kelvin
        self._attr_is_on = is_on
        self._attr_supported_color_modes = {self._attr_color_mode}

        # A lamp with color can shine warm and cold white, too, as real ones do.
        if hs:
            self._attr_color_mode = ColorMode.HS
            self._attr_hs_color = hs
            self._attr_supported_color_modes = {ColorMode.COLOR_TEMP, ColorMode.HS}
        elif not can_dim:
            self._attr_color_mode = ColorMode.ONOFF
            self._attr_supported_color_modes = {ColorMode.ONOFF}

    def turn_off(self, **_: Any) -> None:
        """Turn off."""
        self._attr_is_on = False
        self.schedule_update_ha_state()

    def turn_on(self, **kwargs: Any) -> None:
        """Turn on, with a new brightness, color or warmth if one is given."""
        self._attr_brightness = kwargs.get(ATTR_BRIGHTNESS, self.brightness)
        self._attr_color_temp_kelvin = kwargs.get(ATTR_COLOR_TEMP_KELVIN, self.color_temp_kelvin)
        self._attr_hs_color = kwargs.get(ATTR_HS_COLOR, self.hs_color)

        if ATTR_HS_COLOR in kwargs:
            self._attr_color_mode = ColorMode.HS
        elif ATTR_COLOR_TEMP_KELVIN in kwargs:
            self._attr_color_mode = ColorMode.COLOR_TEMP

        self._attr_is_on = True
        self.schedule_update_ha_state()


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all lamps."""
    async_add_entities(
        [
            Lamp("bathroom_mirror", "Bathroom", "Mirror light"),
            Lamp("bedroom_lamp", "Bedroom", "Bedside lamp", kelvin=2400),
            Lamp("bedroom_strip", "Bedroom", "LED strip", is_on=True, hs=(280, 100)),
            Lamp("dining_room_pendant", "Dining Room", "Pendant lamp", is_on=True),
            Lamp(
                "dining_room_sideboard",
                "Dining Room",
                "Sideboard lamp",
                is_available=False,
                kelvin=2700,
            ),
            Lamp("hallway_ceiling", "Hallway", "Ceiling light", is_on=PICTURES),
            Lamp("hallway_wall", "Hallway", "Wall light", can_dim=False),
            Lamp("kitchen_ceiling", "Kitchen", "Ceiling light", is_on=True),
            Lamp(
                "living_room_floor",
                "Living Room",
                "Floor lamp",
                hs=(24, 90) if PICTURES else None,
                is_on=True,
                kelvin=2700,
            ),
            Lamp("office_desk", "Office", "Desk lamp", is_on=True, kelvin=2700),
        ]
    )
