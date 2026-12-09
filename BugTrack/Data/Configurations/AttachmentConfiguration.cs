using BugTrack.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BugTrack.Data.Configurations;

public sealed class AttachmentConfiguration : EntityConfiguration<Attachment>
{
    protected override void ConfigureEntity(EntityTypeBuilder<Attachment> b)
    {
        b.ToTable("Attachments");
        b.Property(a => a.Type).HasConversion<string>().HasMaxLength(16);
        b.Property(a => a.Url).HasMaxLength(2048);
        b.Property(a => a.StorageKey).HasMaxLength(200);
        b.Property(a => a.FileName).HasMaxLength(255);
        b.Property(a => a.ContentType).HasMaxLength(100);

        b.HasIndex(a => a.StorageKey);
        b.HasOne<Ticket>().WithMany(t => t.Attachments).HasForeignKey("TicketId").IsRequired(false).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(a => a.UploadedBy).WithMany().HasForeignKey("UploadedById").IsRequired().OnDelete(DeleteBehavior.Restrict);
    }
}
