"""Made-up heating."""

from typing import Any

from homeassistant.components.climate import ClimateEntity, ClimateEntityFeature, HVACMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import ATTR_TEMPERATURE, UnitOfTemperature
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .entity import MadeUpEntity
from .model import ROOMS


class Heating(MadeUpEntity, ClimateEntity):
    """A radiator that takes a target and changes nothing in the made-up climate."""

    _attr_hvac_mode = HVACMode.HEAT
    _attr_hvac_modes = [HVACMode.HEAT, HVACMode.OFF]
    _attr_max_temp = 28
    _attr_min_temp = 8
    _attr_name = None
    _attr_supported_features = ClimateEntityFeature.TARGET_TEMPERATURE
    _attr_target_temperature_step = 0.5
    _attr_native_temperature_unit = UnitOfTemperature.CELSIUS

    def __init__(self, room: str, target: float) -> None:
        """Start with a target."""
        super().__init__(f"climate.{room}_heating", ROOMS[room].name, "Heating")
        self._attr_native_current_temperature = ROOMS[room].temperature_at(dt_util.utcnow())
        self._attr_native_target_temperature = target

    def set_hvac_mode(self, hvac_mode: HVACMode) -> None:
        """Turn on or off."""
        self._attr_hvac_mode = hvac_mode
        self.schedule_update_ha_state()

    def set_temperature(self, **kwargs: Any) -> None:
        """Take a new target."""
        self._attr_native_target_temperature = kwargs[ATTR_TEMPERATURE]
        self.schedule_update_ha_state()


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all radiators."""
    async_add_entities([Heating("bathroom", 22), Heating("living_room", 21)])
