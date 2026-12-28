# dsh-checkup-sandbox — one disposable, offline workspace per model attempt.
# Build:  docker build -t dsh-checkup-sandbox:1.0.2 sandbox/checkup
# The plugin pins this tag and records the resolved image id in each run snapshot.
FROM node:24-bookworm@sha256:2eff7bfe375e165896a9398f15ec98647a1882909c9fb31fca16dd3e1dfe3624

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g; s|http://security.debian.org|https://security.debian.org|g' /etc/apt/sources.list.d/debian.sources \
 && apt-get update -o Acquire::Retries=5 \
 && apt-get install -y --no-install-recommends -o Acquire::Retries=5 -o Acquire::http::Timeout=120 \
      python3 python3-numpy python3-pil python3-sympy \
      python3-minimal libpython3.11-stdlib \
      ca-certificates procps less fonts-dejavu-core fonts-liberation \
 && rm -rf /var/lib/apt/lists/*
RUN apt-get update -o Acquire::Retries=8 \
 && apt-get install -y --no-install-recommends -o Acquire::Retries=8 -o Acquire::http::Timeout=180 \
      chromium \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /opt/checkup \
 && chmod 0755 /opt/checkup

# Keep one HTTP client in the image: the offline self-check must prove that an
# actual `curl` invocation fails, not merely that the binary is absent.
RUN apt-get update -o Acquire::Retries=8 \
 && apt-get install -y --no-install-recommends -o Acquire::Retries=8 -o Acquire::http::Timeout=120 curl \
 && rm -rf /var/lib/apt/lists/*

COPY agent.cjs /opt/checkup/agent.cjs
RUN chmod 0644 /opt/checkup/agent.cjs

# Sleep is only the container's idle PID 1. Every real operation is a short
# `docker exec` into this same cgroup-limited, network-less container.
ENTRYPOINT []
CMD ["sleep", "infinity"]
