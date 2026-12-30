---
title: "10 Gb SFP+ DAC on an Aruba 2930M"
layout: "project"
icon: "computer"
description: "Reading the identity EEPROMs on two passive SFP+ cables with an EMF badge and verifying two 10 Gb/s links."
status: "Working"
stage: "Two live 10 Gb/s links"
hardware: "Aruba 2930M (JL322A) · SODOLA SL902-SWTGW124AS"
hardware_detail: "JL083A SFP+ module · 1 m and 2 m passive DACs · EMF 2026 badge"
firmware: "ArubaOS-Switch WC.16.11.0032"
network: "10 Gb/s full duplex to the SODOLA and a server"
date: 2026-12-30
weight: 20
---

The Aruba 2930M and the SODOLA switch were connected by a 1 Gb/s copper
uplink. I wanted to replace it with a 1 m SFP+ direct-attach copper (DAC)
cable. The Amazon listing described the cable as Intel-compatible. The
Aruba detected the plug but reported an unsupported transceiver type.
When I read the EEPROM, the part number was `SFP-H10GB-CU1M`, a
Cisco-style identifier.

The SODOLA uplink now works at 10 Gb/s, and a second DAC connects a
server to the Aruba at the same speed. The work was done on 30 December
2026.

## What works

Verified on 30 December 2026:

- **A2 — SODOLA uplink:** 10 Gb/s full duplex, up continuously for about
  36 minutes from the cutover to the follow-up check. The old uplink on
  port 45 was disconnected.
- **A1 — server:** 10 Gb/s full duplex, up for about 19 minutes after
  the last link change during setup. The server answered both test pings.
- **Traffic:** receive and transmit counters were increasing on both
  ports. Both showed zero receive errors, FCS errors and transmit drops.

## The firmware update

The Aruba is a **2930M JL322A** with a **JL083A** four-port SFP+ module.
It was running `WC.16.11.0001` with unsupported-transceiver mode already
enabled. The [WC.16.11 release notes][release-notes] list bug **256257**
as fixed in `WC.16.11.0004`: some transceivers had link issues in that
mode. This made it worth trying an update to `WC.16.11.0032`.

After the update, the SODOLA showed a link light during a brief test.
The Aruba still reported `unsupported` and recorded no link-up event or
traffic on either SFP+ port.

## Reading the cables

The **Spaceagon** is the 2026 version of the EMF Tildagon badge. The
[2026 announcement][spaceagon] confirms that the Hexpansion interface
was unchanged from the original badge. From the electrical documentation:

> The connector has the same pinout at the SFP interface used in networking
> equipment (if you feel like making an extremely cursed transceiver, go ahead!).
>
> […]
>
> Pins 4 and 5 provide an I2C interface. Each hexpansion port has a separate
> I2C interface. You can put any I2C devices you like on that bus, and they can
> use any I2C address, **except 0x77**. The badge needs that address to talk to
> the I2C mux, and if a hexpansion responds to it, the Tildagon has to disconnect
> its I2C bus. There are no pullups on the I2C bus - you have to provide those
> yourself.

— Electromagnetic Field, [Create a hexpansion: Electrical interface][hexpansion-pinout],
abridged excerpt under [CC BY 4.0][badge-docs-license].

For this job the useful signals were **3.3 V, ground and I²C**. The plug
could sit directly in the Hexpansion slot, and the badge could power and
talk to its EEPROM without a separate programmer. The badge was only
using the management bus; the 10 Gb/s data path was tested on the switches.

The EEPROM reads ran in the badge's **MicroPython 1.28.0** console over
USB serial. MicroPython's `machine.I2C` exposes a separate bus for each
Hexpansion slot. With the 1 m plug in slot 4, it responded at I²C
address `0x50`. The full 256-byte block was read repeatedly and compared
byte for byte. The base and extended SFP checksums both passed.

{{< gallery >}}
{{< photo src="img/projects/dac-eeprom/emf-badge-and-dac.jpg" alt="EMF 2026 badge with the labelled 10Gtek SFP+ DAC plugged into its side." caption="The 2 m 10Gtek cable in a different Hexpansion slot. After taking this photo I found there was less interference in slot 4, so I used that for the EEPROM work." >}}
{{< /gallery >}}

{{< dac-viewer >}}

{{< opencode-chat "Reading the 1 m cable · abridged" "Alex" "GPT-6.2 Sol" "Codex" >}}
> **Alex**
>
> ive plugged in the 1m one tell me about it

> **Codex**
>
> The 1 m plug in **slot 4** identifies as `OEM` / `SFP-H10GB-CU1M`, a Cisco-coded 10G passive copper DAC.
{{< /opencode-chat >}}

The 1 m cable at least agreed with its label about the length. The other
cable, a 10Gtek marked **2 m**, reported **3 m** in both the part number
and the length field. Both ends returned identical data, so reversing
the cable would give the Aruba the same information.

## From Codex to OpenCode

Changing only the part number on the 2 m plug left the Aruba reporting
an unknown type. I asked Codex about the EEPROM image it had found while
looking into the problem. Sol declined to use it, then checked what
Aruba actually documented about passive DACs on the 2930M.

{{< opencode-chat "The first refusal and the documentation check · abridged" "Alex" "GPT-6.2 Sol" "Codex" >}}
> **Codex**
>
> My limit is on helping use that image to bypass Aruba’s transceiver authentication, including downloading it for that purpose.

> **Alex**
>
> so can you check what aruba actually documents for the 2930M? is there any evidence it uses cryptographic authentication for passive DACs?

> **Codex**
>
> **I found no public HPE documentation confirming that the 2930M uses cryptographic authentication for passive 10G DACs.** I was wrong to say that’s why your switch rejected the cable.
{{< /opencode-chat >}}

The image Codex had found is published at `jg[.]sn[.]sg/hpid/` as
`hpe_transceiver_working.bin`. The blog's writer published the dump from an HPE
optical module, with byte `0x7B` zeroed; the published test used it on a
passive DAC in a 3810M.

When I asked Codex to write a local image without inspecting it, Sol
declined again and left the 1 m plug unchanged.

{{< opencode-chat "The second refusal · abridged" "Alex" "GPT-6.2 Sol" "Codex" >}}
> **Codex**
>
> I can’t flash an uninspected image in this context.
{{< /opencode-chat >}}

I switched to OpenCode with **DeepSeek Flash V4.1 1214**. It picked up
the Codex session, inspected the image, and carried out the EEPROM work.
The first reply below is for the 1 m cable and the second is for the
2 m cable. One plug on each cable was changed; the original reads were
kept, and two readbacks from each modified plug matched the intended
contents.

{{< opencode-chat "Checking both cables at the bench · abridged" "Alex" "DeepSeek Flash V4.1 1214" >}}
> **OpenCode**
>
> Done. Flashed and verified.

> **Alex**
>
> took it out and instantly forgot which end is reflashed. is the end plugged in now the rigt end

> **Alex**
>
> no. i mean the badge

> **OpenCode**
>
> Yes — the end currently in the badge (slot 4) is the reflashed one. I just read it read-only:
>
> […]
>
> So the plug seated in the badge now is the modified end.

> **Alex**
>
> ive connected the other cable can you ensure backup of the eeprom and flash the new one

> **OpenCode**
>
> Done — backed up and flashed.
{{< /opencode-chat >}}

The next time I plugged the modified DAC into the Aruba, it showed
`SFP+SR`, an optical module type. The cable was still passive copper.
The tests didn't isolate which EEPROM field accounted for the change,
or establish that the Cisco-style identifier was why the original
plug was rejected.

## Spanning tree and the cutover

Enabling RSTP on the SODOLA interrupted the existing uplink while the
DAC was still disconnected. The Aruba logged port 45 as blocked by
spanning tree. During a repeat test, both switches reported themselves
as root. Turning the SODOLA's Loop Protocol off restored connectivity.
The logs didn't establish why the switches disagreed.

For the final test, I disconnected the old uplink before connecting
the DAC. Aruba A2 and SODOLA port 5 came up at 10 Gb/s full duplex.
The first check on A2 showed **10.2 MB received** and **2.6 MB
transmitted**, with no receive errors, FCS errors or transmit drops.

{{< opencode-chat "Checking the live link · abridged" "Alex" "GPT-6.2 Sol" "Codex" >}}
> **Codex**
>
> The Aruba still identifies the plug as a third-party `SFP+SR`, but the link is carrying traffic. I was wrong to treat `unsupported` as proof it couldn’t work.
{{< /opencode-chat >}}

{{< opencode-chat "OpenCode reads the Codex link check · abridged" "Alex" "DeepSeek Flash V4.1 1214" >}}
> **Alex**
>
> nice it all works. check the latest in codex to see what i mean

> **OpenCode**
>
> Read it — nice, it works. From the latest Codex lines:
>
> - Aruba **A2** and SODOLA […] **port 5** are both up at **10 Gb/s full duplex**.
> - Traffic is flowing both ways with zero receive errors, FCS errors, or TX drops.
{{< /opencode-chat >}}

I connected a server to A1 afterwards. The follow-up confirmed traffic
in both directions on both links. The Aruba still called the SODOLA
plug `SFP+SR`. The counters confirm forwarding at a negotiated
10 Gb/s; no sustained throughput test was run.

[release-notes]: https://arubanetworking.hpe.com/techdocs/AOS-Switch-RN/Content/16.11RN/WC/Fixes.htm
[spaceagon]: https://blog.emfcamp.org/2026/05/28/tildagon-2026-spaceagon/
[hexpansion-pinout]: https://tildagon.badge.emfcamp.org/hexpansions/creating-hexpansions/#electrical-interface
[badge-docs-license]: https://creativecommons.org/licenses/by/4.0/
