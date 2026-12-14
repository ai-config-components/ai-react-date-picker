# The AI component config handler as a container image, for backends that are not .NET. Build from the repository root,
# because the handler embeds the config schema from schemas/:
#   docker build -f server/src/AiReactDatePicker.Server.Container/Dockerfile -t ai-react-date-picker-server .
# Not pushed to a registry yet; publishing is a later step. Licence: MIT; the third-party notices ship in /app.

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, so the package layer is reused when only code changes.
# server/global.json is left out on purpose: the SDK image's own 10.0 SDK builds the image.
COPY server/Directory.Build.props server/
COPY server/src/AiReactDatePicker.Server/AiReactDatePicker.Server.csproj server/src/AiReactDatePicker.Server/
COPY server/src/AiReactDatePicker.Server.Container/AiReactDatePicker.Server.Container.csproj server/src/AiReactDatePicker.Server.Container/
RUN dotnet restore server/src/AiReactDatePicker.Server.Container/AiReactDatePicker.Server.Container.csproj

COPY schemas/ schemas/
COPY server/src/ server/src/
RUN dotnet publish server/src/AiReactDatePicker.Server.Container/AiReactDatePicker.Server.Container.csproj \
    --no-restore -c Release -o /app -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
LABEL org.opencontainers.image.title="ai-react-date-picker-server" \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY --from=build /app .
# Our licence, and the notices of the packages published into /app: MIT and Apache-2.0 require them.
COPY LICENSE server/src/AiReactDatePicker.Server.Container/THIRD_PARTY_NOTICES.md ./

# The base image's non-root "app" user; Kestrel listens on 8080 (ASPNETCORE_HTTP_PORTS).
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "AiReactDatePicker.Server.Container.dll"]
