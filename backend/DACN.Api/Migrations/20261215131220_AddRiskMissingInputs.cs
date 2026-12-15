using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DACN.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRiskMissingInputs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "MissingInputs",
                table: "RiskPredictions",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MissingInputs",
                table: "RiskPredictions");
        }
    }
}
