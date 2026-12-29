FROM python:3.12-slim
WORKDIR /probe
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL --retry 2 https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_linux_amd64.zip -o /tmp/pb.zip \
 && echo '0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f  /tmp/pb.zip' | sha256sum -c - \
 && unzip -q /tmp/pb.zip pocketbase -d /probe \
 && rm /tmp/pb.zip
COPY run.py revision.txt /probe/
ENV PYTHONUNBUFFERED=1
CMD ["python3", "/probe/run.py"]
