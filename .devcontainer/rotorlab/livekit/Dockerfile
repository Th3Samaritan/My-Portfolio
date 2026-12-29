FROM python:3.12-bookworm AS build
RUN apt-get update && apt-get install -y --no-install-recommends git curl build-essential file pkg-config libxml2-dev libxslt-dev zlib1g-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/lab/engines/ap
RUN curl --retry 3 -fsSL https://firmware.ardupilot.org/Copter/stable-4.7.3/SITL_x86_64_linux_gnu/arducopter -o arducopter && echo '37e8502e9dd7ed19f4e825c37e2992f4128d41f1cc92837c1dc07a172b62cb1e  arducopter' | sha256sum -c - && chmod +x arducopter
RUN curl --retry 3 -fsSL https://raw.githubusercontent.com/ArduPilot/ardupilot/d9c5097c/Tools/autotest/default_params/copter.parm -o copter.parm && echo '5e01345b45d1c6190b28bece5638bbdd4cf1cce35e05bbbf480ab24d2b51aa0e  copter.parm' | sha256sum -c -
WORKDIR /opt/lab/engines
RUN git clone -b v1.18.0 --depth 1 https://github.com/PX4/PX4-Autopilot.git px4 && cd px4 && test "$(git rev-parse HEAD)" = 935addf1d6bec6e955b155494a52e7eb4b750eb3 && git submodule update --init --recursive --depth 1 src/drivers/gps/devices src/lib/cdrstream/cyclonedds src/lib/cdrstream/rosidl src/lib/crypto/monocypher src/lib/events/libevents src/lib/heatshrink/heatshrink src/modules/mavlink/mavlink src/modules/uxrce_dds_client/Micro-XRCE-DDS-Client
WORKDIR /opt/lab/engines/px4
RUN pip install --no-cache-dir 'setuptools<81' wheel && pip install --no-cache-dir "cmake<4" ninja empy==3.3.4 pyros-genmsg jinja2 lark kconfiglib packaging pyyaml jsonschema toml numpy sympy symforce==0.12.0 pymavlink==2.4.50 pyserial
RUN make px4_sitl_sih -j2 && cp -aL build/px4_sitl_sih/etc /opt/px4-runtime-etc
FROM python:3.12-bookworm
WORKDIR /opt/lab
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=build /opt/lab/engines/ap engines/ap
COPY --from=build /opt/lab/engines/px4/build/px4_sitl_sih/bin/px4 engines/px4/build/px4_sitl_sih/bin/px4
COPY --from=build /opt/px4-runtime-etc engines/px4/build/px4_sitl_sih/etc
COPY worker.py .
USER 10001
ENTRYPOINT ["python","worker.py"]
