
FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv unzip && rm -rf /var/lib/apt/lists/*

WORKDIR /opt

COPY Modella-Fixed-Ready.zip /tmp/modella.zip

RUN unzip -q /tmp/modella.zip -d /opt

WORKDIR /opt/Modella-fixed

RUN python3 -m venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH"
ENV NODE_ENV=production

RUN pip install --no-cache-dir -r requirements.txt

RUN npm install --omit=dev

CMD ["npm", "start"]
