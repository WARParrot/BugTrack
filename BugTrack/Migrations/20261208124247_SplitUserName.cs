using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BugTrack.Migrations
{
    /// <inheritdoc />
    public partial class SplitUserName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "FirstName",
                table: "Users",
                type: "TEXT",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "LastName",
                table: "Users",
                type: "TEXT",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Patronymic",
                table: "Users",
                type: "TEXT",
                maxLength: 100,
                nullable: true);

            // Разбираем существующие «Фамилия Имя [Отчество]» в отдельные столбцы:
            // первое слово — фамилия, второе — имя, всё после второго пробела — отчество.
            migrationBuilder.Sql("""
                UPDATE "Users" SET
                    "LastName"    = trim(substr("FullName", 1, instr("FullName" || ' ', ' ') - 1)),
                    "FirstName"   = trim(substr(substr("FullName", instr("FullName" || ' ', ' ') + 1),
                                                1,
                                                instr(substr("FullName", instr("FullName" || ' ', ' ') + 1) || ' ', ' ') - 1)),
                    "Patronymic"  = trim(substr(substr("FullName", instr("FullName" || ' ', ' ') + 1),
                                                instr(substr("FullName", instr("FullName" || ' ', ' ') + 1) || ' ', ' ') + 1))
                WHERE "FullName" LIKE '% %';
                """);

            // Одно слово (например, «Администратор») — и фамилия, и имя, как в CreateAdmin.
            migrationBuilder.Sql("""
                UPDATE "Users" SET "FirstName" = "FullName", "LastName" = "FullName"
                WHERE "FullName" NOT LIKE '% %';
                """);

            migrationBuilder.Sql("""
                UPDATE "Users" SET "Patronymic" = NULL WHERE "Patronymic" = '';
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Users_FullName",
                table: "Users",
                column: "FullName");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_FullName",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "FirstName",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "LastName",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Patronymic",
                table: "Users");
        }
    }
}
