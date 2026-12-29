"""Made-up blinds."""

from typing import Any

from homeassistant.components.cover import (
    ATTR_POSITION,
    CoverDeviceClass,
    CoverEntity,
    CoverEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import MadeUpEntity


class Blinds(MadeUpEntity, CoverEntity):
    """Blinds that move at once."""

    _attr_device_class = CoverDeviceClass.BLIND
    _attr_name = None
    _attr_supported_features = (
        CoverEntityFeature.CLOSE | CoverEntityFeature.OPEN | CoverEntityFeature.SET_POSITION
    )

    def __init__(self, key: str, area: str, position: int) -> None:
        """Start at a position, where 100 is open."""
        super().__init__(f"cover.{key}", area, "Blinds")
        self._attr_current_cover_position = position

    @property
    def is_closed(self) -> bool:
        """Return whether they are down."""
        return self.current_cover_position == 0

    def close_cover(self, **_: Any) -> None:
        """Close."""
        self.set_cover_position(position=0)

    def open_cover(self, **_: Any) -> None:
        """Open."""
        self.set_cover_position(position=100)

    def set_cover_position(self, **kwargs: Any) -> None:
        """Move to a position."""
        self._attr_current_cover_position = kwargs[ATTR_POSITION]
        self.schedule_update_ha_state()


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all blinds."""
    async_add_entities(
        [
            Blinds("bedroom_blinds", "Bedroom", 0),
            Blinds("living_room_blinds", "Living Room", 100),
        ]
    )
