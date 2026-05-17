# Flashing CH57x macro pad

The CH57x macro pad is programmed once with `ch57x-keyboard-tool`.

After flashing, the device works as a normal USB HID keyboard. The OpenWebRX+ plugin does not talk to the device directly; it only listens for keyboard events in the browser.

## Windows example

Put these files in one folder:

```text
ch57x-keyboard-tool.exe
owrx-macrodeck-full-v1.yaml
cd C:\Users\...\ch57x-keyboard-tool-x86_64-pc-windows-msvc

Get-Content .\owrx-macrodeck-full-v1.yaml -Raw | .\ch57x-keyboard-tool.exe validate

Get-Content .\owrx-macrodeck-full-v1.yaml -Raw | .\ch57x-keyboard-tool.exe upload
After upload, unplug and reconnect the macro pad.

HID mapping

Buttons:
Button 1  = Ctrl+Alt+Shift+1
Button 2  = Ctrl+Alt+Shift+2
Button 3  = Ctrl+Alt+Shift+3
Button 4  = Ctrl+Alt+Shift+4
Button 5  = Ctrl+Alt+Shift+5
Button 6  = Ctrl+Alt+Shift+6
Button 7  = Ctrl+Alt+Shift+7
Button 8  = Ctrl+Alt+Shift+8
Button 9  = Ctrl+Alt+Shift+9
Button 10 = Ctrl+Alt+Shift+Q
Button 11 = Ctrl+Alt+Shift+W
Button 12 = Ctrl+Alt+Shift+E
Encoder 1 = F13 / F14 / F15
Encoder 2 = F16 / F17 / F18
Encoder 3 = F19 / F20 / F21
Big encoder = F22 / F23 / F24
