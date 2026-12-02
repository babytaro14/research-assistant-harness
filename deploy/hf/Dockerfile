FROM python:3.11-slim
RUN useradd -m -u 1000 user
USER user
ENV PATH="/home/user/.local/bin:$PATH" PYTHONUNBUFFERED=1
WORKDIR /home/user/app
RUN pip install --no-cache-dir openai httpx pyyaml python-dotenv fastapi "uvicorn[standard]"
COPY --chown=user harness ./harness
COPY --chown=user api ./api
COPY --chown=user modes ./modes
RUN mkdir -p runs
EXPOSE 7860
# One process only: approvals and live sessions are held in memory.
CMD ["uvicorn", "api.server:app", "--host", "0.0.0.0", "--port", "7860"]
