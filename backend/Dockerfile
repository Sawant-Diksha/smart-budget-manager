FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY database/V*.sql database/
COPY backend/ backend/
RUN mvn -B -f backend/pom.xml package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/backend/target/smartspend-1.0.0.jar /app/smartspend.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/smartspend.jar"]
