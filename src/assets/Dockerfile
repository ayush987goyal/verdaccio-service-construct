FROM verdaccio/verdaccio:6

ARG VERDACCIO_CONFIG_BASE64

# Copy startup script owned by the non-root Verdaccio user (UID 10001, GID 65533)
COPY --chown=10001:65533 ./start.sh /verdaccio/start.sh

# Run as the non-root Verdaccio user (UID 10001)
USER 10001

# Write the serialized Verdaccio config.yaml supplied via CDK Docker build args
RUN if [ -n "$VERDACCIO_CONFIG_BASE64" ]; then \
      printf '%s' "$VERDACCIO_CONFIG_BASE64" | base64 -d > /verdaccio/conf/config.yaml; \
    fi

CMD ["/bin/sh", "/verdaccio/start.sh"]
