# Rotorlab live SITL
This separate single-user app runs actual virtual autopilots in temporary, network-isolated Docker containers. It does not accept an endpoint, flight plan, free-form command or file upload. It has no hardware passthrough. PX4 v1.18.0 uses the SIH Quad X model with a minimal module startup sequence. ArduCopter 4.7.3 uses its internal quad model and a requested 4× speed. The graph displays relative altitude reported by the estimator, which may drift. This is a software exercise only.

## Private cloud setup
Use a dedicated x86-64 Linux VM with Docker Engine, Python 3.10+, GitHub and ArduPilot download access. Allow several GB for the initial image build and compiler cache. A 4-core, 8 GB machine is a reasonable starting point. Inside this directory run

    bash setup.sh
    python3 server.py

For an SSH VM, forward port 8731 privately with the SSH option `-L 8731:127.0.0.1:8731`. Visit http://127.0.0.1:8731 on your device. For Codespaces, use the Docker-in-Docker devcontainer feature and open port 8731 from the Ports panel with visibility set to Private. No public port or external proxy is required. Keep the server private. Access to the page grants control of the virtual runs. Stop the server with Ctrl+C and shut down the VM or Codespace after use to limit charges.

Select an engine and press Start flight. A brief preflight wait and initial sensor messages are normal. The runner waits for normal arming checks, commands a simulated takeoff and landing, and reports completion only after ascent and disarm. Stop terminates the simulated process. Press Start flight again to reset. Download the CSV before starting the next run. The server stores only the latest run in memory.

## Implementation and verification
The dashboard binds to IPv4 loopback. On networked hosts the server launches a worker with Docker networking disabled and no mounted volumes. The worker refuses any network interface other than loopback. MAVLink and simulated sensors stay in that namespace. A host already isolated to loopback may launch workers directly with ROTORLAB_HOME pointing at a prepared engines tree and requirements installed. Run one dashboard per host.

The two native workers and local HTTP endpoint were exercised on an isolated Linux sandbox using a locally compiled PX4 and the hash-checked ArduCopter binary. Both produced live telemetry through landing. The Docker image build and Codespaces forwarding were not tested there. The build pins the PX4 revision and checks both ArduPilot downloads. Build dependencies can change. No firmware binaries are included here.

- [PX4 SIH](https://docs.px4.io/main/en/sim_sih/index)
- [PX4 source](https://github.com/PX4/PX4-Autopilot/tree/v1.18.0)
- [ArduPilot SITL](https://ardupilot.org/dev/docs/sitl-simulator-software-in-the-loop.html)
- [ArduCopter source](https://github.com/ArduPilot/ardupilot/tree/d9c5097c)
