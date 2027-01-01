"""A made-up vacuum."""

from homeassistant.components.vacuum import (
    StateVacuumEntity,
    VacuumActivity,
    VacuumEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import MadeUpEntity
from .model import PICTURES


class Vacuum(MadeUpEntity, StateVacuumEntity):
    """A vacuum that is back at its dock at once."""

    _attr_activity = VacuumActivity.CLEANING if PICTURES else VacuumActivity.DOCKED
    _attr_name = None
    _attr_supported_features = (
        VacuumEntityFeature.PAUSE
        | VacuumEntityFeature.RETURN_HOME
        | VacuumEntityFeature.START
        | VacuumEntityFeature.STATE
    )

    def pause(self) -> None:
        """Stop where it is."""
        self._attr_activity = VacuumActivity.PAUSED
        self.schedule_update_ha_state()

    def return_to_base(self, **_: object) -> None:
        """Go back."""
        self._attr_activity = VacuumActivity.DOCKED
        self.schedule_update_ha_state()

    def start(self) -> None:
        """Clean."""
        self._attr_activity = VacuumActivity.CLEANING
        self.schedule_update_ha_state()


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create the vacuum."""
    async_add_entities([Vacuum("vacuum.robi", "Living Room", "Robi")])
