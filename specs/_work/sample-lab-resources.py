"""Sample numeric resources of an explicitly named VidaPlena lab scope only."""

import argparse
import json
import re
import subprocess
import time
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("unit")
parser.add_argument("output", type=Path)
parser.add_argument("--maximum-seconds", type=int, default=300)
args = parser.parse_args()
if not re.fullmatch(r"vp-m4-[A-Za-z0-9_-]+\.scope", args.unit):
    parser.error("Informe o scope próprio do laboratório vp-m4-*.scope")
if args.maximum_seconds <= 0:
    parser.error("maximum-seconds deve ser positivo")
fields = ["ControlGroup", "MemoryMax", "MemorySwapMax", "TasksMax", "CPUQuotaPerSecUSec", "RuntimeMaxUSec"]
command = ["systemctl", "--user", "show", args.unit]
for field in fields:
    command.extend(["-p", field])
raw = subprocess.check_output(command, text=True)
properties = dict(line.split("=", 1) for line in raw.splitlines() if "=" in line)
group = properties.get("ControlGroup", "")
if not group.startswith("/user.slice/") or not group.endswith("/" + args.unit):
    parser.error("Scope não está ativo no cgroup de usuário esperado")
path = Path("/sys/fs/cgroup") / group.lstrip("/")
metrics = ["memory.current", "memory.peak", "memory.swap.current", "memory.events", "cpu.stat", "cpu.max", "pids.current", "pids.events"]
with args.output.open("x") as output:
    args.output.chmod(0o600)
    output.write(json.dumps({"scope": args.unit, "properties": properties, "started_at": time.time()}) + "\n")
    output.flush()
    deadline = time.monotonic() + args.maximum_seconds
    while path.exists() and time.monotonic() < deadline:
        row = {"at": time.time()}
        for field in metrics:
            try:
                row[field] = (path / field).read_text().strip()
            except FileNotFoundError:
                pass
        row["host_memory"] = {line.split(":")[0]: line.split(":")[1].strip() for line in Path("/proc/meminfo").read_text().splitlines() if line.startswith(("MemAvailable:", "SwapFree:"))}
        output.write(json.dumps(row) + "\n")
        output.flush()
        time.sleep(2)
    output.write(json.dumps({"sampler_finished_at": time.time()}) + "\n")
print("Amostragem do scope próprio encerrada.")
