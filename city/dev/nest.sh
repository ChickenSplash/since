#!/bin/bash
# runs a command inside an invisible nested desktop of its own, then stops everything it started
systemd-run --user --quiet --wait --collect --pipe --unit=city-nest-$$ -p RuntimeMaxSec=80 -E PATH="$PATH" --working-directory="$PWD" dbus-run-session -- bash -c '
kwin_wayland --virtual --width 2560 --height 1440 --socket wl-city-test --no-lockscreen >/dev/null 2>&1 & 
sleep 3; WAYLAND_DISPLAY=wl-city-test DISPLAY= timeout 60 "$@"' _ "$@" 2>&1 | grep -E "^day|^ERR"
