FROM eclipse-temurin:21-jdk-alpine AS build

# The default build is unchanged. For the approved core-only release artifact,
# pass MAVEN_ARGS="-Pcore-release" at build time. The profile excludes
# Recruitment classes and the deferred Recruitment migrations, and skips test
# compilation so the artifact never depends on Recruitment sources.
ARG MAVEN_ARGS=""

WORKDIR /app

COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src src
RUN ./mvnw -B package -DskipTests ${MAVEN_ARGS}

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=build /app/target/*.jar app.jar
USER appuser

EXPOSE 8080

# The runtime image is Alpine-based and provides BusyBox wget; curl is absent.
# Docker runs this as appuser. A non-200 health response makes wget exit non-zero.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
