# Installing the OpenWebRX+ plugin

This plugin is installed on the OpenWebRX+ server side.

## Paths

Default OpenWebRX+ receiver plugin path:

/usr/lib/python3/dist-packages/htdocs/plugins/receiver

MacroDeck plugin path:

/usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck/macrodeck.js

OpenWebRX+ receiver init file:

/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js

## Install

Create the plugin directory:

sudo mkdir -p /usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck

Copy the plugin file:

sudo cp macrodeck.js /usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck/macrodeck.js

Add the loader snippet from install/init-snippet.js to:

/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js

## Enable in browser

Open OpenWebRX+ with:

?macrodeck=1

Example:

https://your-openwebrx.example/?macrodeck=1

To disable it in the same browser:

?macrodeck=0

The setting is stored in browser localStorage.

## Notes

The plugin is disabled by default.

It only affects browsers where MacroDeck was enabled with ?macrodeck=1.

Regular OpenWebRX+ visitors are not affected.
