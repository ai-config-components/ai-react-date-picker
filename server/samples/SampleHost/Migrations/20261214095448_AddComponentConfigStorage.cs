using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SampleHost.Migrations
{
    /// <inheritdoc />
    public partial class AddComponentConfigStorage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ComponentConfigs",
                columns: table => new
                {
                    ComponentType = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    ComponentId = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    Config = table.Column<string>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "TEXT", nullable: false),
                    Revision = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ComponentConfigs", x => new { x.ComponentType, x.ComponentId });
                });

            migrationBuilder.CreateTable(
                name: "ComponentConfigVersions",
                columns: table => new
                {
                    Id = table.Column<long>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    ComponentType = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    ComponentId = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    SavedAt = table.Column<string>(type: "TEXT", maxLength: 32, nullable: false),
                    Summary = table.Column<string>(type: "TEXT", nullable: false),
                    Config = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ComponentConfigVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ComponentConfigVersions_ComponentConfigs_ComponentType_ComponentId",
                        columns: x => new { x.ComponentType, x.ComponentId },
                        principalTable: "ComponentConfigs",
                        principalColumns: new[] { "ComponentType", "ComponentId" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ComponentConfigVersions_ComponentType_ComponentId_SavedAt",
                table: "ComponentConfigVersions",
                columns: new[] { "ComponentType", "ComponentId", "SavedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ComponentConfigVersions");

            migrationBuilder.DropTable(
                name: "ComponentConfigs");
        }
    }
}
