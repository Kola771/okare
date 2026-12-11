import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBlockedAtToUsers1732320000035 implements MigrationInterface {
  name = 'AddBlockedAtToUsers1732320000035';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';

    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "users" ADD "blockedAt" TIMESTAMPTZ`);
    } else {
      await queryRunner.query(`ALTER TABLE \`users\` ADD \`blockedAt\` DATETIME NULL`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';

    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "blockedAt"`);
    } else {
      await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`blockedAt\``);
    }
  }
}
