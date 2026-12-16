using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DACN.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSectionMeetings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SectionMeetings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CourseSectionId = table.Column<int>(type: "int", nullable: false),
                    Weekday = table.Column<int>(type: "int", nullable: false),
                    StartPeriod = table.Column<int>(type: "int", nullable: false),
                    PeriodCount = table.Column<int>(type: "int", nullable: false),
                    RoomId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SectionMeetings", x => x.Id);
                    table.CheckConstraint("CK_SectionMeetings_Schedule", "[Weekday] BETWEEN 2 AND 8 AND [StartPeriod] BETWEEN 1 AND 12 AND [PeriodCount] >= 1 AND [StartPeriod] + [PeriodCount] - 1 <= 12");
                    table.ForeignKey(
                        name: "FK_SectionMeetings_CourseSections_CourseSectionId",
                        column: x => x.CourseSectionId,
                        principalTable: "CourseSections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SectionMeetings_Rooms_RoomId",
                        column: x => x.RoomId,
                        principalTable: "Rooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SectionMeetings_CourseSectionId",
                table: "SectionMeetings",
                column: "CourseSectionId");

            migrationBuilder.CreateIndex(
                name: "IX_SectionMeetings_RoomId",
                table: "SectionMeetings",
                column: "RoomId");

            // Giữ lịch học đang có: mỗi lớp đã xếp lịch thành một buổi học trong bảng mới
            migrationBuilder.Sql(@"
INSERT INTO SectionMeetings (CourseSectionId, Weekday, StartPeriod, PeriodCount, RoomId)
SELECT Id, Weekday, StartPeriod, PeriodCount, RoomId
FROM CourseSections
WHERE Weekday IS NOT NULL AND StartPeriod IS NOT NULL AND PeriodCount IS NOT NULL AND RoomId IS NOT NULL;");

            migrationBuilder.DropForeignKey(
                name: "FK_CourseSections_Rooms_RoomId",
                table: "CourseSections");

            migrationBuilder.DropIndex(
                name: "IX_CourseSections_RoomId",
                table: "CourseSections");

            migrationBuilder.DropCheckConstraint(
                name: "CK_CourseSections_Schedule",
                table: "CourseSections");

            migrationBuilder.DropColumn(
                name: "PeriodCount",
                table: "CourseSections");

            migrationBuilder.DropColumn(
                name: "RoomId",
                table: "CourseSections");

            migrationBuilder.DropColumn(
                name: "StartPeriod",
                table: "CourseSections");

            migrationBuilder.DropColumn(
                name: "Weekday",
                table: "CourseSections");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "PeriodCount",
                table: "CourseSections",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RoomId",
                table: "CourseSections",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "StartPeriod",
                table: "CourseSections",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Weekday",
                table: "CourseSections",
                type: "int",
                nullable: true);

            // Trả lại một buổi học (buổi sớm nhất) cho mỗi lớp
            migrationBuilder.Sql(@"
UPDATE c SET Weekday = m.Weekday, StartPeriod = m.StartPeriod, PeriodCount = m.PeriodCount, RoomId = m.RoomId
FROM CourseSections c
JOIN SectionMeetings m ON m.Id = (SELECT TOP 1 x.Id FROM SectionMeetings x WHERE x.CourseSectionId = c.Id ORDER BY x.Weekday, x.StartPeriod);");

            migrationBuilder.DropTable(
                name: "SectionMeetings");

            migrationBuilder.CreateIndex(
                name: "IX_CourseSections_RoomId",
                table: "CourseSections",
                column: "RoomId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_CourseSections_Schedule",
                table: "CourseSections",
                sql: "([Weekday] IS NULL AND [StartPeriod] IS NULL AND [PeriodCount] IS NULL AND [RoomId] IS NULL) OR ([Weekday] BETWEEN 2 AND 8 AND [StartPeriod] BETWEEN 1 AND 12 AND [PeriodCount] >= 1 AND [StartPeriod] + [PeriodCount] - 1 <= 12 AND [RoomId] IS NOT NULL)");

            migrationBuilder.AddForeignKey(
                name: "FK_CourseSections_Rooms_RoomId",
                table: "CourseSections",
                column: "RoomId",
                principalTable: "Rooms",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
