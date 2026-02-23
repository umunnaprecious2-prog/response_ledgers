#!/usr/bin/env python
"""
Simple script to start both backend and frontend servers
"""
import subprocess
import sys
import time
import shutil
import os

print("=" * 60)
print("Starting Response Ledger Application")
print("=" * 60)

# Start backend
print("\n[1] Starting Backend API on http://127.0.0.1:8000")
print("-" * 60)
backend_cmd = [
    sys.executable, 
    "-m", 
    "uvicorn", 
    "response_ledger.main:app",
    "--host", "127.0.0.1",
    "--port", "8000",
    "--reload"
]

try:
    backend = subprocess.Popen(
        backend_cmd,
        cwd="backend",
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )
    print(f"✓ Backend started (PID: {backend.pid})")
except Exception as e:
    print(f"✗ Failed to start backend: {e}")
    sys.exit(1)

time.sleep(5)

# Start frontend
print("\n[2] Starting Frontend on http://localhost:3000")
print("-" * 60)

# Try direct next binary from node_modules, or npm
next_binary = os.path.join("frontend", "node_modules", ".bin", "next.cmd")
npm_path = shutil.which("npm")

if os.path.exists(next_binary):
    # Use next directly
    frontend_cmd = [next_binary, "dev"]
    print(f"Using next binary: {next_binary}")
elif npm_path:
    frontend_cmd = [npm_path, "run", "dev"]
    print(f"Using npm: {npm_path}")
else:
    print(f"✗ npm/next not found. Trying with 'npm run dev' anyway...")
    frontend_cmd = ["npm", "run", "dev"]

try:
    frontend = subprocess.Popen(
        frontend_cmd,
        cwd="frontend",
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )
    print(f"✓ Frontend started (PID: {frontend.pid})")
except Exception as e:
    print(f"✗ Failed to start frontend: {e}")
    backend.terminate()
    sys.exit(1)

print("\n" + "=" * 60)
print("✓ All servers started!")
print("=" * 60)
print("\nApp URL: http://localhost:3000")
print("\nPress Ctrl+C to stop servers")
print("=" * 60)

try:
    while True:
        time.sleep(1)
except KeyboardInterrupt:
    print("\n\nShutting down...")
    backend.terminate()
    frontend.terminate()
    backend.wait()
    frontend.wait()
    print("Done!")
