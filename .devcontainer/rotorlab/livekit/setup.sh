#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
test "$(uname -m)" = x86_64 || { echo "Use an x86-64 Linux cloud host"; exit 1; }
for i in {1..45}; do docker info >/dev/null 2>&1 && break; sleep 2; done
docker info >/dev/null
docker build -t rotorlab-sitl:1 .
